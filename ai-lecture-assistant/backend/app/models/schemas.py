from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum


# ─── Enums ─────────────────────────────────────────────────────────────────

class FileType(str, Enum):
    VIDEO = "video"
    AUDIO = "audio"
    PDF = "pdf"
    DOCX = "docx"
    PPTX = "pptx"
    YOUTUBE = "youtube"


class ProcessingStatus(str, Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class Language(str, Enum):
    ENGLISH = "english"
    HINDI = "hindi"
    KANNADA = "kannada"
    TAMIL = "tamil"


# ─── Auth Models ────────────────────────────────────────────────────────────

class UserSignup(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: Dict[str, Any]


class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    created_at: datetime


# ─── Lecture Models ──────────────────────────────────────────────────────────

class LectureCreate(BaseModel):
    title: Optional[str] = None
    youtube_url: Optional[str] = None
    language: Language = Language.ENGLISH


class LectureResponse(BaseModel):
    id: str
    user_id: str
    title: str
    file_type: FileType
    file_name: Optional[str]
    file_path: Optional[str]
    youtube_url: Optional[str]
    status: ProcessingStatus
    transcript: Optional[str]
    short_summary: Optional[str]
    detailed_summary: Optional[str]
    key_points: Optional[List[str]]
    topics: Optional[List[Dict[str, Any]]]
    timestamps: Optional[List[Dict[str, Any]]]
    notes: Optional[Dict[str, Any]]
    knowledge_graph: Optional[List[Dict[str, Any]]]
    language: str
    duration_seconds: Optional[float]
    created_at: datetime
    updated_at: Optional[datetime]
    error_message: Optional[str]


# ─── Summary Models ──────────────────────────────────────────────────────────

class SummaryRequest(BaseModel):
    lecture_id: str
    language: Language = Language.ENGLISH
    summary_type: str = "all"  # short, detailed, key_points, all


class SummaryResponse(BaseModel):
    lecture_id: str
    short_summary: Optional[str]
    detailed_summary: Optional[str]
    key_points: Optional[List[str]]
    important_topics: Optional[List[str]]
    topics: Optional[List[Dict[str, Any]]]
    timestamps: Optional[List[Dict[str, Any]]]
    notes: Optional[Dict[str, Any]]


# ─── Quiz Models ─────────────────────────────────────────────────────────────

class QuizQuestion(BaseModel):
    question: str
    options: List[str]
    correct_answer: int  # index 0-3
    explanation: str


class QuizResponse(BaseModel):
    id: str
    lecture_id: str
    questions: List[QuizQuestion]
    created_at: datetime


class QuizSubmission(BaseModel):
    quiz_id: str
    answers: List[int]  # user's selected option indexes


class QuizResult(BaseModel):
    quiz_id: str
    score: int
    total: int
    percentage: float
    feedback: List[Dict[str, Any]]


# ─── Chat Models ─────────────────────────────────────────────────────────────

class ChatMessage(BaseModel):
    lecture_id: str
    message: str
    language: Language = Language.ENGLISH


class ChatResponse(BaseModel):
    answer: str
    sources: Optional[List[str]]
    message_id: str


class ChatHistory(BaseModel):
    id: str
    lecture_id: str
    user_id: str
    message: str
    answer: str
    created_at: datetime


# ─── Search Models ───────────────────────────────────────────────────────────

class SearchRequest(BaseModel):
    query: str
    limit: int = 5


class SearchResult(BaseModel):
    lecture_id: str
    lecture_title: str
    file_type: str
    snippet: str
    relevance_score: float
    section: Optional[str]


# ─── Analytics Models ────────────────────────────────────────────────────────

class AnalyticsResponse(BaseModel):
    total_lectures: int
    total_hours: float
    quizzes_taken: int
    avg_quiz_score: float
    weekly_progress: List[Dict[str, Any]]
    file_type_breakdown: Dict[str, int]
    recent_activity: List[Dict[str, Any]]


# ─── Study Planner ────────────────────────────────────────────────────────────

class StudyPlanRequest(BaseModel):
    lecture_ids: List[str]
    days: int = 7
    hours_per_day: float = 2.0


class StudyPlanResponse(BaseModel):
    plan: List[Dict[str, Any]]
    total_content_hours: float
    recommendations: List[str]


# ─── Concept Simplifier ──────────────────────────────────────────────────────

class SimplifyRequest(BaseModel):
    text: str
    lecture_id: Optional[str] = None


class SimplifyResponse(BaseModel):
    original: str
    simplified: str
    analogy: Optional[str]
    examples: Optional[List[str]]
