from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks
from fastapi.responses import FileResponse
from bson import ObjectId
from datetime import datetime
import os
import logging

from app.core.security import get_current_user
from app.core.database import get_database
from app.core.config import settings
from app.services.groq_service import generate_podcast_script
from app.services.podcast_service import generate_podcast_audio

router = APIRouter(prefix="/podcast", tags=["Podcast"])
logger = logging.getLogger(__name__)

PODCAST_DIR = os.path.join(settings.upload_dir, "podcasts")
os.makedirs(PODCAST_DIR, exist_ok=True)


@router.get("/{lecture_id}")
async def get_podcast(
    lecture_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Get podcast status and info for a lecture"""
    lecture = await db.lectures.find_one({
        "_id": ObjectId(lecture_id),
        "user_id": current_user["id"]
    })
    if not lecture:
        raise HTTPException(404, "Lecture not found")

    podcast = lecture.get("podcast")
    if not podcast:
        return {"status": "not_generated", "lecture_id": lecture_id}

    return {
        "status":       podcast.get("status", "not_generated"),
        "lecture_id":   lecture_id,
        "language":     podcast.get("language"),
        "duration":     podcast.get("duration"),
        "script":       podcast.get("script"),
        "created_at":   podcast.get("created_at"),
        "audio_url":    f"/api/podcast/{lecture_id}/audio" if podcast.get("status") == "completed" else None,
    }


@router.post("/{lecture_id}/generate")
async def generate_podcast(
    lecture_id: str,
    background_tasks: BackgroundTasks,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Generate a podcast from lecture content"""
    lecture = await db.lectures.find_one({
        "_id": ObjectId(lecture_id),
        "user_id": current_user["id"]
    })
    if not lecture:
        raise HTTPException(404, "Lecture not found")
    if not lecture.get("transcript"):
        raise HTTPException(400, "Lecture has no transcript yet")
    if lecture.get("status") != "completed":
        raise HTTPException(400, "Lecture is still processing")

    # Check if already generating
    existing = lecture.get("podcast", {})
    if existing.get("status") == "generating":
        return {"status": "generating", "message": "Podcast is already being generated"}

    # Mark as generating
    await db.lectures.update_one(
        {"_id": ObjectId(lecture_id)},
        {"$set": {"podcast.status": "generating", "podcast.created_at": datetime.utcnow()}}
    )

    # Generate in background
    background_tasks.add_task(
        _generate_podcast_bg,
        lecture_id,
        lecture["transcript"],
        lecture.get("language", "english"),
        str(current_user["id"])
    )

    return {
        "status":  "generating",
        "message": "Podcast generation started — this takes 1-2 minutes"
    }


async def _generate_podcast_bg(
    lecture_id: str,
    transcript: str,
    language: str,
    user_id: str
):
    """Background task to generate podcast"""
    from app.core.database import get_database
    db = get_database()
    oid = ObjectId(lecture_id)

    try:
        logger.info(f"[{lecture_id}] Generating podcast script in {language}...")
        script = await generate_podcast_script(transcript, language)

        if not script or len(script.strip()) < 50:
            raise Exception("Generated script is too short or empty")

        logger.info(f"[{lecture_id}] Converting script to audio...")
        audio_path = await generate_podcast_audio(
            script=script,
            language=language,
            output_dir=PODCAST_DIR,
            lecture_id=lecture_id
        )

        # Get duration
        from pydub import AudioSegment
        audio = AudioSegment.from_mp3(audio_path)
        duration_seconds = len(audio) / 1000

        await db.lectures.update_one(
            {"_id": oid},
            {"$set": {
                "podcast": {
                    "status":     "completed",
                    "language":   language,
                    "script":     script,
                    "audio_path": audio_path,
                    "duration":   round(duration_seconds, 1),
                    "created_at": datetime.utcnow()
                }
            }}
        )
        logger.info(f"✅ [{lecture_id}] Podcast complete: {duration_seconds:.1f}s")

    except Exception as e:
        logger.error(f"❌ [{lecture_id}] Podcast failed: {e}")
        await db.lectures.update_one(
            {"_id": oid},
            {"$set": {
                "podcast.status":        "failed",
                "podcast.error_message": str(e)
            }}
        )


@router.get("/{lecture_id}/audio")
async def get_podcast_audio(
    lecture_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Stream the podcast MP3 file"""
    lecture = await db.lectures.find_one({
        "_id": ObjectId(lecture_id),
        "user_id": current_user["id"]
    })
    if not lecture:
        raise HTTPException(404, "Lecture not found")

    podcast = lecture.get("podcast", {})
    if podcast.get("status") != "completed":
        raise HTTPException(404, "Podcast not generated yet")

    audio_path = podcast.get("audio_path")
    if not audio_path or not os.path.exists(audio_path):
        raise HTTPException(404, "Audio file not found — please regenerate")

    return FileResponse(
        audio_path,
        media_type="audio/mpeg",
        filename=f"podcast_{lecture_id}.mp3"
    )


@router.delete("/{lecture_id}")
async def delete_podcast(
    lecture_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Delete a generated podcast"""
    lecture = await db.lectures.find_one({
        "_id": ObjectId(lecture_id),
        "user_id": current_user["id"]
    })
    if not lecture:
        raise HTTPException(404, "Lecture not found")

    podcast = lecture.get("podcast", {})
    audio_path = podcast.get("audio_path")
    if audio_path and os.path.exists(audio_path):
        try:
            os.remove(audio_path)
        except Exception:
            pass

    await db.lectures.update_one(
        {"_id": ObjectId(lecture_id)},
        {"$unset": {"podcast": ""}}
    )
    return {"message": "Podcast deleted"}