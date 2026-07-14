from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

# --- Token Schemas ---
class Token(BaseModel):
    access_token: str
    token_type: str
    success: Optional[bool] = True
    token: Optional[str] = None
    public_id: Optional[str] = None
    user: Optional[dict] = None

class TokenData(BaseModel):
    email: Optional[str] = None
    role: Optional[str] = None

# --- User Schemas ---
class UserBase(BaseModel):
    email: EmailStr
    full_name: str
    role: Optional[str] = "candidate"  # candidate, recruiter, admin, superadmin

class UserCreate(UserBase):
    password: str
    username: Optional[str] = None
    display_name: Optional[str] = None

class UserResponse(UserBase):
    id: str
    public_id: str
    username: Optional[str] = None
    display_name: Optional[str] = None
    profile_photo: Optional[str] = None
    invitation_code: Optional[str] = None
    referral_code: Optional[str] = None
    is_active: bool
    email_verified: bool = False
    created_at: datetime
    last_login: Optional[datetime] = None
    
    phone_number: Optional[str] = None
    location: Optional[str] = None
    about_me: Optional[str] = None
    preferred_job_role: Optional[str] = None
    experience_level: Optional[str] = None
    expected_salary: Optional[str] = None
    github_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    visibility_settings: Optional[dict] = None

    class Config:
        from_attributes = True

class UserUpdate(BaseModel):
    phone_number: Optional[str] = None
    location: Optional[str] = None
    about_me: Optional[str] = None
    preferred_job_role: Optional[str] = None
    experience_level: Optional[str] = None
    expected_salary: Optional[str] = None
    github_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    visibility_settings: Optional[dict] = None
    profile_photo: Optional[str] = None

# --- Company Schemas ---
class CompanyBase(BaseModel):
    name: str
    code: str
    portal_subdomain: Optional[str] = None

class CompanyCreate(CompanyBase):
    pass

class CompanyResponse(CompanyBase):
    id: str
    public_id: str
    created_at: datetime

    class Config:
        from_attributes = True

# --- Interview Schemas (Templates & Invites) ---
class InterviewBase(BaseModel):
    title: str
    job_description: Optional[str] = None
    difficulty: Optional[str] = "Mid"
    passkey_protected: Optional[bool] = False
    max_participants: Optional[int] = 50
    expiry_date: Optional[datetime] = None
    is_one_time: Optional[bool] = False

class InterviewCreate(InterviewBase):
    company_id: str
    password: Optional[str] = None

class InterviewResponse(InterviewBase):
    id: str
    public_id: str
    company_id: str
    status: str
    invite_code: str
    created_at: datetime

    class Config:
        from_attributes = True

# --- Resume Schemas ---
class ResumeBase(BaseModel):
    filename: str
    file_name: Optional[str] = None
    file_size: Optional[int] = None
    skills: Optional[str] = None
    experience: Optional[str] = None
    education: Optional[str] = None
    projects: Optional[str] = None
    certifications: Optional[str] = None
    languages: Optional[str] = None
    summary: Optional[str] = None
    job_role: Optional[str] = None

class ResumeAnalysisResponse(BaseModel):
    id: str
    experience_level: Optional[str] = None
    strengths: Optional[str] = None
    weaknesses: Optional[str] = None
    missing_skills: Optional[str] = None
    project_quality: Optional[str] = None
    resume_quality: Optional[str] = None
    grammar: Optional[str] = None
    class Config:
        from_attributes = True

class ResumeSkillResponse(BaseModel):
    id: str
    name: str
    category: Optional[str] = None
    class Config:
        from_attributes = True

class ResumeProjectResponse(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    technologies: Optional[str] = None
    score: Optional[int] = None
    class Config:
        from_attributes = True

class ResumeRoleResponse(BaseModel):
    id: str
    role_name: str
    match_percentage: int
    reason: Optional[str] = None
    required_missing_skills: Optional[str] = None
    suggested_learning_path: Optional[str] = None
    class Config:
        from_attributes = True

class ResumeScoreResponse(BaseModel):
    id: str
    overall_score: Optional[int] = None
    ats_score: Optional[int] = None
    skill_match_score: Optional[int] = None
    communication_score: Optional[int] = None
    technical_score: Optional[int] = None
    class Config:
        from_attributes = True

class ResumeCreate(ResumeBase):
    user_id: str
    file_path: str
    parsed_text: Optional[str] = None

class ResumeResponse(ResumeBase):
    id: str
    public_id: str
    user_id: str
    uploaded_at: Optional[datetime] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    analysis: Optional[ResumeAnalysisResponse] = None
    structured_skills: List[ResumeSkillResponse] = []
    structured_projects: List[ResumeProjectResponse] = []
    recommended_roles: List[ResumeRoleResponse] = []
    scores: Optional[ResumeScoreResponse] = None
    
    # Custom attributes for Hackathon compatibility
    success: Optional[bool] = True
    resumeId: Optional[str] = None
    fileName: Optional[str] = None
    path: Optional[str] = None
    message: Optional[str] = "Resume uploaded successfully"

    class Config:
        from_attributes = True

# --- Question Schemas ---
class QuestionBase(BaseModel):
    question_text: str
    type: str
    order: int

class QuestionResponse(QuestionBase):
    id: str
    public_id: str
    session_id: str

    class Config:
        from_attributes = True

# --- Response Schemas ---
class ResponseBase(BaseModel):
    transcript: Optional[str] = None
    communication_score: Optional[float] = None
    confidence_score: Optional[float] = None
    technical_score: Optional[float] = None
    professionalism_score: Optional[float] = None
    overall_score: Optional[float] = None
    feedback_text: Optional[str] = None
    duration_seconds: Optional[int] = None

class ResponseCreate(ResponseBase):
    question_id: str

class ResponseDetail(ResponseBase):
    id: str
    session_id: str
    question_id: str
    video_path: Optional[str] = None
    audio_path: Optional[str] = None

    class Config:
        from_attributes = True

# --- Feedback Schemas ---
class FeedbackBase(BaseModel):
    communication_grade: float
    confidence_grade: float
    technical_grade: float
    professionalism_grade: float
    overall_grade: float
    strengths: Optional[str] = None
    weaknesses: Optional[str] = None
    suggestions: Optional[str] = None
    learning_resources: Optional[str] = None

class FeedbackResponse(FeedbackBase):
    id: str
    public_id: str
    session_id: str
    created_at: datetime

    class Config:
        from_attributes = True

# --- Interview Session Schemas ---
class InterviewSessionBase(BaseModel):
    job_title: str
    job_description: Optional[str] = None
    difficulty: str

class InterviewSessionCreate(InterviewSessionBase):
    interview_id: Optional[str] = None

class InterviewSessionResponse(InterviewSessionBase):
    id: str
    public_id: str
    interview_id: Optional[str] = None
    user_id: str
    recruiter_id: Optional[str] = None
    company_id: Optional[str] = None
    status: str
    created_at: datetime
    questions: List[QuestionResponse] = []
    feedback: Optional[FeedbackResponse] = None

    class Config:
        from_attributes = True

# --- Chat Schemas ---
class ChatMessageCreate(BaseModel):
    message: str
    duration_seconds: Optional[int] = None

# --- Proctoring & Face Verification Schemas ---
class FaceEnrollRequest(BaseModel):
    face_template: str

class FaceVerifyRequest(BaseModel):
    email: EmailStr
    face_template: str

class ProctoringEventCreate(BaseModel):
    event_type: str
    details: Optional[str] = None

class ProctoringEventResponse(BaseModel):
    id: str
    session_id: str
    event_type: str
    details: Optional[str] = None
    timestamp: datetime

    class Config:
        from_attributes = True

# --- WebAuthn & Fingerprint Schemas ---
class WebAuthnRegisterOptions(BaseModel):
    challenge: str
    challenge_token: str
    user_id: str
    user_email: str
    rp_name: str
    rp_id: str

class WebAuthnRegisterRequest(BaseModel):
    id: str
    rawId: str
    type: str
    response: dict  # Will be validated internally by the webauthn library
    challenge_token: str

class WebAuthnLoginOptions(BaseModel):
    challenge: str
    challenge_token: str
    allowed_credentials: List[str] = []

class WebAuthnLoginRequest(BaseModel):
    id: str
    rawId: str
    type: str
    response: dict
    challenge_token: str
    email: EmailStr

# --- Notification Schemas ---
class NotificationResponse(BaseModel):
    id: str
    public_id: str
    title: str
    message: str
    read: bool
    created_at: datetime

    class Config:
        from_attributes = True

# --- Audit Log Schemas ---
class AuditLogResponse(BaseModel):
    id: str
    user_id: Optional[str] = None
    action: str
    details: Optional[str] = None
    timestamp: datetime

    class Config:
        from_attributes = True

# --- Networking & Messaging Schemas ---
class ConnectionBase(BaseModel):
    status: str

class ConnectionResponse(ConnectionBase):
    id: str
    sender_id: str
    receiver_id: str
    created_at: datetime
    sender: Optional[UserResponse] = None
    receiver: Optional[UserResponse] = None
    
    class Config:
        from_attributes = True

class MessageBase(BaseModel):
    message: str

class MessageCreate(MessageBase):
    receiver_id: str

class MessageResponse(MessageBase):
    id: str
    conversation_id: str
    sender_id: str
    receiver_id: str
    read_status: str
    created_at: datetime

    class Config:
        from_attributes = True

class ConversationResponse(BaseModel):
    id: str
    candidate_one: str
    candidate_two: str
    created_at: datetime
    other_user: Optional[UserResponse] = None
    last_message: Optional[MessageResponse] = None

    class Config:
        from_attributes = True
