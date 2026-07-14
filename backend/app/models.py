from sqlalchemy import Column, Integer, String, Text, Float, ForeignKey, DateTime, Boolean, JSON
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid
from app.database import Base

def generate_uuid():
    return str(uuid.uuid4())

class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    public_id = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String, nullable=False)
    role = Column(String, default="candidate")
    is_active = Column(Boolean, default=True)
    username = Column(String, unique=True, index=True, nullable=True)
    display_name = Column(String, nullable=True)
    profile_photo = Column(String, nullable=True)
    invitation_code = Column(String, unique=True, nullable=True)
    referral_code = Column(String, unique=True, nullable=True)
    face_template = Column(Text, nullable=True)
    fingerprint_registered = Column(Boolean, default=False)
    
    # Candidate Profile & Networking Fields
    phone_number = Column(String, nullable=True)
    location = Column(String, nullable=True)
    about_me = Column(Text, nullable=True)
    preferred_job_role = Column(String, nullable=True)
    experience_level = Column(String, nullable=True)
    expected_salary = Column(String, nullable=True)
    github_url = Column(String, nullable=True)
    linkedin_url = Column(String, nullable=True)
    portfolio_url = Column(String, nullable=True)
    visibility_settings = Column(JSON, nullable=True) # e.g. {"phone": false, "email": false}

    created_at = Column(DateTime, default=datetime.utcnow)
    last_login = Column(DateTime, nullable=True)

    resumes = relationship("Resume", back_populates="user", cascade="all, delete-orphan")
    sessions = relationship("InterviewSession", back_populates="user", foreign_keys="[InterviewSession.user_id]", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")

class Company(Base):
    __tablename__ = "companies"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    public_id = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    code = Column(String, unique=True, index=True, nullable=False)
    portal_subdomain = Column(String, unique=True, index=True, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    interviews = relationship("Interview", back_populates="company", cascade="all, delete-orphan")

class Interview(Base):
    __tablename__ = "interviews"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    public_id = Column(String, unique=True, index=True, nullable=False)
    company_id = Column(String, ForeignKey("companies.id"), nullable=False)
    title = Column(String, nullable=False)
    job_description = Column(Text, nullable=True)
    difficulty = Column(String, default="Mid")
    status = Column(String, default="active")
    passkey_protected = Column(Boolean, default=False)
    password_hash = Column(String, nullable=True)
    max_participants = Column(Integer, default=50)
    expiry_date = Column(DateTime, nullable=True)
    invite_code = Column(String, unique=True, index=True, nullable=False)
    is_one_time = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    company = relationship("Company", back_populates="interviews")
    sessions = relationship("InterviewSession", back_populates="interview")

class Resume(Base):
    __tablename__ = "resumes"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    public_id = Column(String, unique=True, index=True, nullable=False)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    filename = Column(String, nullable=False)
    file_name = Column(String, nullable=True)
    file_path = Column(String, nullable=False)
    file_size = Column(Integer, nullable=True)
    parsed_text = Column(Text, nullable=True)
    skills = Column(Text, nullable=True)
    experience = Column(Text, nullable=True)
    education = Column(Text, nullable=True)
    projects = Column(Text, nullable=True)
    certifications = Column(Text, nullable=True)
    languages = Column(Text, nullable=True)
    summary = Column(Text, nullable=True)
    job_role = Column(String, nullable=True)
    uploaded_at = Column(DateTime, default=datetime.utcnow)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="resumes")
    analysis = relationship("ResumeAnalysis", back_populates="resume", cascade="all, delete-orphan", uselist=False)
    structured_skills = relationship("ResumeSkill", back_populates="resume", cascade="all, delete-orphan")
    structured_projects = relationship("ResumeProject", back_populates="resume", cascade="all, delete-orphan")
    recommended_roles = relationship("ResumeRole", back_populates="resume", cascade="all, delete-orphan")
    scores = relationship("ResumeScore", back_populates="resume", cascade="all, delete-orphan", uselist=False)

class ResumeAnalysis(Base):
    __tablename__ = "resume_analysis"
    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    resume_id = Column(String, ForeignKey("resumes.id"), nullable=False)
    experience_level = Column(String, nullable=True)
    strengths = Column(Text, nullable=True)
    weaknesses = Column(Text, nullable=True)
    missing_skills = Column(Text, nullable=True)
    project_quality = Column(String, nullable=True)
    resume_quality = Column(String, nullable=True)
    grammar = Column(String, nullable=True)
    
    resume = relationship("Resume", back_populates="analysis")

class ResumeSkill(Base):
    __tablename__ = "resume_skills"
    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    resume_id = Column(String, ForeignKey("resumes.id"), nullable=False)
    name = Column(String, nullable=False)
    category = Column(String, nullable=True)
    
    resume = relationship("Resume", back_populates="structured_skills")

class ResumeProject(Base):
    __tablename__ = "resume_projects"
    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    resume_id = Column(String, ForeignKey("resumes.id"), nullable=False)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    technologies = Column(Text, nullable=True)
    score = Column(Integer, nullable=True)
    
    resume = relationship("Resume", back_populates="structured_projects")

class ResumeRole(Base):
    __tablename__ = "resume_roles"
    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    resume_id = Column(String, ForeignKey("resumes.id"), nullable=False)
    role_name = Column(String, nullable=False)
    match_percentage = Column(Integer, nullable=False)
    reason = Column(Text, nullable=True)
    required_missing_skills = Column(Text, nullable=True)
    suggested_learning_path = Column(Text, nullable=True)
    
    resume = relationship("Resume", back_populates="recommended_roles")

class ResumeScore(Base):
    __tablename__ = "resume_scores"
    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    resume_id = Column(String, ForeignKey("resumes.id"), nullable=False)
    overall_score = Column(Integer, nullable=True)
    ats_score = Column(Integer, nullable=True)
    skill_match_score = Column(Integer, nullable=True)
    communication_score = Column(Integer, nullable=True)
    technical_score = Column(Integer, nullable=True)
    
    resume = relationship("Resume", back_populates="scores")

class InterviewSession(Base):
    __tablename__ = "interview_sessions"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    public_id = Column(String, unique=True, index=True, nullable=False)
    interview_id = Column(String, ForeignKey("interviews.id"), nullable=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    recruiter_id = Column(String, ForeignKey("users.id"), nullable=True)
    company_id = Column(String, ForeignKey("companies.id"), nullable=True)
    job_title = Column(String, nullable=False)
    job_description = Column(Text, nullable=True)
    difficulty = Column(String, default="Mid")
    status = Column(String, default="pending")
    transcript_json = Column(Text, nullable=True)  # JSON array of transcript entries
    completed_at = Column(DateTime, nullable=True)
    duration_minutes = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="sessions", foreign_keys=[user_id])
    interview = relationship("Interview", back_populates="sessions")
    questions = relationship("Question", back_populates="session", cascade="all, delete-orphan")
    responses = relationship("Response", back_populates="session", cascade="all, delete-orphan")
    feedback = relationship("Feedback", back_populates="session", uselist=False, cascade="all, delete-orphan")
    proctoring_events = relationship("ProctoringEvent", back_populates="session", cascade="all, delete-orphan")

class Question(Base):
    __tablename__ = "questions"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    public_id = Column(String, unique=True, index=True, nullable=False)
    session_id = Column(String, ForeignKey("interview_sessions.id"), nullable=False)
    question_text = Column(Text, nullable=False)
    type = Column(String, nullable=False)
    order = Column(Integer, default=1)

    session = relationship("InterviewSession", back_populates="questions")
    responses = relationship("Response", back_populates="question", cascade="all, delete-orphan")

class Response(Base):
    __tablename__ = "responses"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    session_id = Column(String, ForeignKey("interview_sessions.id"), nullable=False)
    question_id = Column(String, ForeignKey("questions.id"), nullable=False)
    transcript = Column(Text, nullable=True)
    video_path = Column(String, nullable=True)
    audio_path = Column(String, nullable=True)
    communication_score = Column(Float, nullable=True)
    confidence_score = Column(Float, nullable=True)
    technical_score = Column(Float, nullable=True)
    professionalism_score = Column(Float, nullable=True)
    overall_score = Column(Float, nullable=True)
    feedback_text = Column(Text, nullable=True)
    duration_seconds = Column(Integer, nullable=True)

    session = relationship("InterviewSession", back_populates="responses")
    question = relationship("Question", back_populates="responses")

class Feedback(Base):
    __tablename__ = "feedbacks"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    public_id = Column(String, unique=True, index=True, nullable=False)
    session_id = Column(String, ForeignKey("interview_sessions.id"), nullable=False, unique=True)
    communication_grade = Column(Float, nullable=False)
    confidence_grade = Column(Float, nullable=False)
    technical_grade = Column(Float, nullable=False)
    professionalism_grade = Column(Float, nullable=False)
    overall_grade = Column(Float, nullable=False)
    strengths = Column(Text, nullable=True)        # JSON array of positive points
    weaknesses = Column(Text, nullable=True)       # JSON array of negative points
    suggestions = Column(Text, nullable=True)      # JSON array of improvement suggestions
    learning_resources = Column(Text, nullable=True)
    positive_points = Column(Text, nullable=True)  # JSON array ['Strong technical knowledge', ...]
    negative_points = Column(Text, nullable=True)  # JSON array ['Used filler words', ...]
    improvement_plan = Column(Text, nullable=True) # JSON array of actionable tips
    filler_word_count = Column(Integer, nullable=True)
    eye_contact_score = Column(Float, nullable=True)
    response_clarity_score = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    session = relationship("InterviewSession", back_populates="feedback")

class ProctoringEvent(Base):
    __tablename__ = "proctoring_events"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    session_id = Column(String, ForeignKey("interview_sessions.id"), nullable=False)
    event_type = Column(String, nullable=False)
    details = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow)

    session = relationship("InterviewSession", back_populates="proctoring_events")

class FaceProfile(Base):
    __tablename__ = "face_profiles"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    encrypted_embedding = Column(Text, nullable=False)
    quality_score = Column(Float, default=95.0)
    enrollment_date = Column(DateTime, default=datetime.utcnow)

class FaceVerificationLog(Base):
    __tablename__ = "face_verification_logs"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow)
    success = Column(Boolean, nullable=False)
    event_type = Column(String, nullable=False)
    details = Column(Text, nullable=True)

class InterviewVerificationLog(Base):
    __tablename__ = "interview_verification_logs"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    session_id = Column(String, ForeignKey("interview_sessions.id"), nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow)
    confidence_score = Column(Float, nullable=False)
    status = Column(String, nullable=False)

class BiometricCredential(Base):
    __tablename__ = "biometric_credentials"

    credential_uuid = Column(String, primary_key=True, default=generate_uuid, index=True)
    candidate_uuid = Column(String, ForeignKey("users.id"), nullable=False)
    credential_id = Column(Text, nullable=False)
    public_key = Column(Text, nullable=False)
    sign_count = Column(Integer, default=0)
    transports = Column(String, nullable=True)
    device_name = Column(String, default="Unknown Device")
    created_at = Column(DateTime, default=datetime.utcnow)
    last_used = Column(DateTime, default=datetime.utcnow)

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    public_id = Column(String, unique=True, index=True, nullable=False)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    title = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="notifications")

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=True)
    action = Column(String, nullable=False)
    details = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow)

class Connection(Base):
    __tablename__ = "connections"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    sender_id = Column(String, ForeignKey("users.id"), nullable=False)
    receiver_id = Column(String, ForeignKey("users.id"), nullable=False)
    status = Column(String, default="Pending") # Pending, Accepted, Rejected
    created_at = Column(DateTime, default=datetime.utcnow)
    
    sender = relationship("User", foreign_keys=[sender_id])
    receiver = relationship("User", foreign_keys=[receiver_id])

class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    candidate_one = Column(String, ForeignKey("users.id"), nullable=False)
    candidate_two = Column(String, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    user_one = relationship("User", foreign_keys=[candidate_one])
    user_two = relationship("User", foreign_keys=[candidate_two])
    messages = relationship("Message", back_populates="conversation", cascade="all, delete-orphan")

class Message(Base):
    __tablename__ = "messages"

    id = Column(String, primary_key=True, default=generate_uuid, index=True)
    conversation_id = Column(String, ForeignKey("conversations.id"), nullable=False)
    sender_id = Column(String, ForeignKey("users.id"), nullable=False)
    receiver_id = Column(String, ForeignKey("users.id"), nullable=False)
    message = Column(Text, nullable=False)
    read_status = Column(String, default="Sent") # Sent, Delivered, Read
    created_at = Column(DateTime, default=datetime.utcnow)
    
    conversation = relationship("Conversation", back_populates="messages")
    sender = relationship("User", foreign_keys=[sender_id])
    receiver = relationship("User", foreign_keys=[receiver_id])
