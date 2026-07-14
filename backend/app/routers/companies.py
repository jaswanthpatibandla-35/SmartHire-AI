from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime

from app.database import get_db
from app.routers.auth import get_current_user, require_role
from app import models, schemas, utils

router = APIRouter(prefix="/api/companies", tags=["Companies"])

@router.post("", response_model=schemas.CompanyResponse, status_code=status.HTTP_201_CREATED)
def create_company(
    company_in: schemas.CompanyCreate,
    current_user: models.User = Depends(require_role(["admin", "superadmin"])),
    db: Session = Depends(get_db)
):
    # Check duplicate
    dup = db.query(models.Company).filter(models.Company.code == company_in.code).first()
    if dup:
        raise HTTPException(status_code=400, detail="Company code already exists")
        
    public_id = utils.generate_sequential_id(db, models.Company, "SH-COM")
    db_company = models.Company(
        public_id=public_id,
        name=company_in.name,
        code=company_in.code,
        portal_subdomain=company_in.portal_subdomain
    )
    db.add(db_company)
    db.commit()
    db.refresh(db_company)
    
    # Audit log
    audit = models.AuditLog(
        user_id=current_user.id,
        action="create_company",
        details=f"Company '{db_company.name}' created with public ID: {db_company.public_id}"
    )
    db.add(audit)
    db.commit()
    
    return db_company

@router.get("", response_model=List[schemas.CompanyResponse])
def list_companies(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return db.query(models.Company).order_by(models.Company.created_at.desc()).all()

@router.get("/{company_id}", response_model=schemas.CompanyResponse)
def get_company(
    company_id: str,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company = db.query(models.Company).filter(models.Company.public_id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    return company
