from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from typing import List, Optional
import os
import time
from datetime import datetime
from urllib.parse import urlparse
from jose import jwt, JWTError

from webauthn import (
    generate_registration_options,
    verify_registration_response,
    generate_authentication_options,
    verify_authentication_response,
    options_to_json,
)
from webauthn.helpers.structs import (
    RegistrationCredential,
    AuthenticationCredential,
    AuthenticatorSelectionCriteria,
    AuthenticatorAttachment,
    UserVerificationRequirement,
)
from webauthn.helpers.exceptions import InvalidRegistrationResponse, InvalidAuthenticationResponse

from app.database import get_db
from app.routers.auth import get_current_user
from app import models, schemas, utils

router = APIRouter(prefix="/api/auth/webauthn", tags=["WebAuthn Passkey Authentication"])

class LoginOptionsRequest(BaseModel):
    email: EmailStr

# --- Routes ---

@router.post("/register-options")
def get_register_options(
    request: Request,
    current_user: models.User = Depends(get_current_user)
):
    host = request.headers.get("host", "localhost").split(":")[0]
    rp_id = host
    rp_name = "SmartHire AI Platform"

    options = generate_registration_options(
        rp_id=rp_id,
        rp_name=rp_name,
        user_id=current_user.id.encode("utf-8"),
        user_name=current_user.email,
        user_display_name=current_user.full_name,
        authenticator_selection=AuthenticatorSelectionCriteria(
            authenticator_attachment=AuthenticatorAttachment.PLATFORM,
            user_verification=UserVerificationRequirement.PREFERRED,
        ),
    )
    
    # We return the exact JSON the standard `webauthn` module generates, plus our token
    response_json = options_to_json(options)
    import json
    parsed = json.loads(response_json)
    
    # Store safe base64url challenge in a stateless JWT
    challenge_b64 = parsed["challenge"]
    expiry = int(time.time()) + 300
    token_payload = {
        "challenge": challenge_b64,
        "exp": expiry,
        "sub": current_user.email
    }
    challenge_token = jwt.encode(token_payload, utils.SECRET_KEY, algorithm=utils.ALGORITHM)
    
    parsed["challenge_token"] = challenge_token
    return parsed


@router.post("/register")
def register_credential(
    request: Request,
    payload: schemas.WebAuthnRegisterRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    challenge_token = payload.challenge_token
    if not challenge_token:
        raise HTTPException(status_code=400, detail="Missing challenge token")

    try:
        token_data = jwt.decode(challenge_token, utils.SECRET_KEY, algorithms=[utils.ALGORITHM])
        expected_challenge = token_data.get("challenge")
    except JWTError:
        raise HTTPException(status_code=400, detail="Challenge token expired or invalid")

    host = request.headers.get("host", "localhost").split(":")[0]
    rp_id = host
    
    referer = request.headers.get("referer", "")
    if referer:
        parsed = urlparse(referer)
        origin = f"{parsed.scheme}://{parsed.netloc}"
    else:
        origin = f"http://{host}:5173"

    try:
        verification = verify_registration_response(
            credential=payload.model_dump(),
            expected_challenge=expected_challenge.encode("utf-8") if isinstance(expected_challenge, str) else expected_challenge,
            expected_origin=origin,
            expected_rp_id=rp_id,
            require_user_verification=False,
        )
    except InvalidRegistrationResponse as e:
        raise HTTPException(status_code=400, detail=f"Registration failed: {str(e)}")

    # Try mapping transports from response if present
    transports_list = payload.response.get("transports", [])
    transports_str = ",".join(transports_list) if transports_list else None

    db_credential = models.BiometricCredential(
        candidate_uuid=current_user.id,
        credential_id=verification.credential_id.decode("utf-8") if isinstance(verification.credential_id, bytes) else verification.credential_id,
        public_key=verification.credential_public_key.decode("utf-8") if isinstance(verification.credential_public_key, bytes) else verification.credential_public_key,
        sign_count=verification.sign_count,
        transports=transports_str,
        device_name="Registered Device"
    )
    db.add(db_credential)
    current_user.fingerprint_registered = True
    
    enroll_log = models.FaceVerificationLog(
        user_id=current_user.id,
        success=True,
        event_type="fingerprint_enrollment_success",
        details="Fingerprint passkey credential registered successfully via WebAuthn API."
    )
    db.add(enroll_log)
    db.commit()
    
    return {"message": "Passkey registered successfully", "success": True}


@router.post("/login-options")
def get_login_options(
    request: Request,
    payload: LoginOptionsRequest,
    db: Session = Depends(get_db)
):
    user = db.query(models.User).filter(models.User.email == payload.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Email not registered")
        
    credentials = db.query(models.BiometricCredential).filter(models.BiometricCredential.candidate_uuid == user.id).all()
    if not credentials:
        raise HTTPException(status_code=404, detail="No passkeys registered for this account")

    host = request.headers.get("host", "localhost").split(":")[0]
    rp_id = host
    
    options = generate_authentication_options(
        rp_id=rp_id,
        allow_credentials=[c.credential_id for c in credentials],
        user_verification=UserVerificationRequirement.PREFERRED,
    )
    
    response_json = options_to_json(options)
    import json
    parsed = json.loads(response_json)

    challenge_b64 = parsed["challenge"]
    expiry = int(time.time()) + 300
    token_payload = {
        "challenge": challenge_b64,
        "exp": expiry,
        "sub": user.email
    }
    challenge_token = jwt.encode(token_payload, utils.SECRET_KEY, algorithm=utils.ALGORITHM)
    
    parsed["challenge_token"] = challenge_token
    return parsed


@router.post("/login", response_model=schemas.Token)
def login_with_passkey(
    request: Request,
    payload: schemas.WebAuthnLoginRequest,
    db: Session = Depends(get_db)
):
    email = payload.email
    if not email:
        raise HTTPException(status_code=400, detail="Missing email")

    user = db.query(models.User).filter(models.User.email == email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Email not registered")

    challenge_token = payload.challenge_token
    if not challenge_token:
        raise HTTPException(status_code=400, detail="Missing challenge token")

    try:
        token_data = jwt.decode(challenge_token, utils.SECRET_KEY, algorithms=[utils.ALGORITHM])
        expected_challenge = token_data.get("challenge")
    except JWTError:
        raise HTTPException(status_code=400, detail="Challenge token expired or invalid")

    credential_id = payload.id
    if not credential_id:
        raise HTTPException(status_code=400, detail="Missing credential id")

    credential = db.query(models.BiometricCredential).filter(
        models.BiometricCredential.candidate_uuid == user.id,
        models.BiometricCredential.credential_id == credential_id
    ).first()
    
    if not credential:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Fingerprint passkey verification failed. Credential not registered on this device."
        )

    host = request.headers.get("host", "localhost").split(":")[0]
    rp_id = host
    referer = request.headers.get("referer", "")
    if referer:
        parsed = urlparse(referer)
        origin = f"{parsed.scheme}://{parsed.netloc}"
    else:
        origin = f"http://{host}:5173"

    try:
        verification = verify_authentication_response(
            credential=payload.model_dump(),
            expected_challenge=expected_challenge.encode("utf-8") if isinstance(expected_challenge, str) else expected_challenge,
            expected_origin=origin,
            expected_rp_id=rp_id,
            credential_public_key=credential.public_key.encode("utf-8") if isinstance(credential.public_key, str) else credential.public_key,
            credential_current_sign_count=credential.sign_count,
            require_user_verification=False,
        )
    except InvalidAuthenticationResponse as e:
        # Log failure
        failure_log = models.FaceVerificationLog(
            user_id=user.id,
            success=False,
            event_type="fingerprint_match_failed",
            details=f"Passkey verification failed: {str(e)}"
        )
        db.add(failure_log)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Passkey verification failed: {str(e)}"
        )

    # Update sign count
    credential.sign_count = verification.new_sign_count
    credential.last_used = datetime.utcnow()
    
    # Log successful verification
    login_log = models.FaceVerificationLog(
        user_id=user.id,
        success=True,
        event_type="fingerprint_match_success",
        details="Passkey assertion signature verified successfully via WebAuthn credential check."
    )
    db.add(login_log)
    user.last_login = datetime.utcnow()
    db.commit()
    
    # Audit log
    audit = models.AuditLog(
        user_id=user.id,
        action="login_fingerprint",
        details=f"User logged in successfully via WebAuthn passkey. SmartHire ID: {user.public_id}"
    )
    db.add(audit)
    db.commit()

    # Generate JWT
    access_token = utils.create_access_token(data={"sub": user.email, "role": user.role})
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "success": True,
        "token": access_token,
        "user": {
            "id": user.id,
            "public_id": user.public_id,
            "name": user.full_name,
            "email": user.email,
            "role": user.role,
            "username": user.username,
            "display_name": user.display_name
        }
    }

@router.delete("/credential")
def remove_passkey(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    db.query(models.BiometricCredential).filter(models.BiometricCredential.candidate_uuid == current_user.id).delete()
    current_user.fingerprint_registered = False
    
    log = models.FaceVerificationLog(
        user_id=current_user.id,
        success=True,
        event_type="fingerprint_removed",
        details="All WebAuthn credential passkeys deleted from user profile."
    )
    db.add(log)
    db.commit()
    return {"message": "Passkey credentials removed successfully", "success": True}
