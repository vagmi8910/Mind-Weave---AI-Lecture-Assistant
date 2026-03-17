from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form, BackgroundTasks
from datetime import datetime
from bson import ObjectId
import os
import aiofiles
import uuid
from typing import Optional
from app.core.security import get_current_user
from app.core.database import get_database
from app.core.config import settings
from app.models.schemas import LectureCreate, FileType
from app.services.processing_service import process_lecture_async

router = APIRouter(prefix="/upload", tags=["Upload"])

ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".avi", ".mov", ".mkv", ".webm"}
ALLOWED_AUDIO_EXTENSIONS = {".mp3", ".wav", ".m4a", ".ogg", ".flac"}
ALLOWED_DOC_EXTENSIONS = {".pdf", ".docx", ".doc", ".pptx", ".ppt"}


def get_file_type(filename: str) -> FileType:
    ext = os.path.splitext(filename.lower())[1]
    if ext in ALLOWED_VIDEO_EXTENSIONS:
        return FileType.VIDEO
    elif ext in ALLOWED_AUDIO_EXTENSIONS:
        return FileType.AUDIO
    elif ext == ".pdf":
        return FileType.PDF
    elif ext in {".docx", ".doc"}:
        return FileType.DOCX
    elif ext in {".pptx", ".ppt"}:
        return FileType.PPTX
    else:
        raise ValueError(f"Unsupported file type: {ext}")


def get_upload_subdir(file_type: FileType) -> str:
    if file_type == FileType.VIDEO:
        return "videos"
    elif file_type == FileType.AUDIO:
        return "audio"
    else:
        return "documents"


@router.post("/file")
async def upload_file(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    language: str = Form("english"),
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Upload a video, audio, PDF, DOCX, or PPTX file"""
    max_size = settings.max_file_size_mb * 1024 * 1024
    content = await file.read()
    if len(content) > max_size:
        raise HTTPException(400, f"File too large. Max {settings.max_file_size_mb}MB")

    try:
        file_type = get_file_type(file.filename)
    except ValueError as e:
        raise HTTPException(400, str(e))

    subdir = get_upload_subdir(file_type)
    unique_name = f"{uuid.uuid4()}{os.path.splitext(file.filename)[1]}"
    file_path = os.path.join(settings.upload_dir, subdir, unique_name)

    async with aiofiles.open(file_path, "wb") as f:
        await f.write(content)

    lecture_title = title or os.path.splitext(file.filename)[0]
    now = datetime.utcnow()
    lecture_doc = {
        "user_id": current_user["id"],
        "title": lecture_title,
        "file_type": file_type.value,
        "file_name": file.filename,
        "file_path": file_path,
        "file_size_bytes": len(content),
        "status": "pending",
        "language": language,
        "transcript": None,
        "short_summary": None,
        "detailed_summary": None,
        "key_points": [],
        "topics": [],
        "timestamps": [],
        "notes": {},
        "knowledge_graph": [],
        "duration_seconds": 0,
        "created_at": now,
        "updated_at": now,
    }
    result = await db.lectures.insert_one(lecture_doc)
    lecture_id = str(result.inserted_id)

    background_tasks.add_task(process_lecture_async, lecture_id, file_type.value, language)

    return {
        "lecture_id": lecture_id,
        "title": lecture_title,
        "file_type": file_type.value,
        "status": "pending",
        "message": "File uploaded. Processing started in background."
    }


@router.post("/youtube")
async def upload_youtube(
    background_tasks: BackgroundTasks,
    data: LectureCreate,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """
    Process a YouTube video URL.
    Returns IMMEDIATELY — processing happens in background.
    Poll /lectures/{id}/status to track progress.
    """
    if not data.youtube_url:
        raise HTTPException(400, "YouTube URL is required")

    # Validate URL format only — no network call here
    url = data.youtube_url.strip()
    if "youtube.com" not in url and "youtu.be" not in url:
        raise HTTPException(400, "Please enter a valid YouTube URL")

    # Extract video ID for title fallback
    video_id = "unknown"
    if "v=" in url:
        video_id = url.split("v=")[1].split("&")[0]
    elif "youtu.be/" in url:
        video_id = url.split("youtu.be/")[1].split("?")[0]

    now = datetime.utcnow()
    title = data.title or f"YouTube Video ({video_id})"

    lecture_doc = {
        "user_id": current_user["id"],
        "title": title,
        "file_type": "youtube",
        "file_name": None,
        "file_path": None,
        "youtube_url": url,
        "youtube_thumbnail": f"https://img.youtube.com/vi/{video_id}/hqdefault.jpg",
        "file_size_bytes": 0,
        "status": "pending",
        "language": data.language.value,
        "transcript": None,
        "short_summary": None,
        "detailed_summary": None,
        "key_points": [],
        "topics": [],
        "timestamps": [],
        "notes": {},
        "knowledge_graph": [],
        "duration_seconds": 0,
        "created_at": now,
        "updated_at": now,
    }

    result = await db.lectures.insert_one(lecture_doc)
    lecture_id = str(result.inserted_id)

    # Start background processing — returns immediately
    background_tasks.add_task(
        process_lecture_async, lecture_id, "youtube", data.language.value
    )

    return {
        "lecture_id": lecture_id,
        "title": title,
        "file_type": "youtube",
        "status": "pending",
        "thumbnail": f"https://img.youtube.com/vi/{video_id}/hqdefault.jpg",
        "duration_seconds": 0,
        "message": "YouTube video queued. Processing started in background."
    }


@router.delete("/{lecture_id}")
async def delete_lecture(
    lecture_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Delete a lecture and all associated data"""
    try:
        lecture = await db.lectures.find_one({
            "_id": ObjectId(lecture_id),
            "user_id": current_user["id"]
        })
    except Exception:
        raise HTTPException(400, "Invalid lecture ID")

    if not lecture:
        raise HTTPException(404, "Lecture not found")

    # Delete file if exists
    if lecture.get("file_path") and os.path.exists(lecture["file_path"]):
        try:
            os.remove(lecture["file_path"])
        except Exception:
            pass

    # Delete vector store
    from app.services.vector_service import delete_lecture_index
    delete_lecture_index(lecture_id)

    # Delete from DB
    await db.lectures.delete_one({"_id": ObjectId(lecture_id)})
    await db.quizzes.delete_many({"lecture_id": lecture_id})
    await db.chat_history.delete_many({"lecture_id": lecture_id})

    return {"message": "Lecture deleted successfully"}