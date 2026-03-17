from fastapi import APIRouter, HTTPException, Depends, UploadFile, File
import os
import uuid
import aiofiles
from app.core.security import get_current_user
from app.core.config import settings
from app.services.whisper_service import transcribe_audio

router = APIRouter(prefix="/voice", tags=["Voice"])


@router.post("/transcribe")
async def transcribe_voice(
    audio: UploadFile = File(...),
    current_user=Depends(get_current_user),
):
    """
    Receive audio blob from browser microphone,
    transcribe with Whisper and return the text.
    """
    # Save uploaded audio to temp file
    ext = ".webm"
    if audio.content_type:
        if "wav" in audio.content_type:
            ext = ".wav"
        elif "mp4" in audio.content_type or "m4a" in audio.content_type:
            ext = ".m4a"
        elif "ogg" in audio.content_type:
            ext = ".ogg"

    temp_path = os.path.join(settings.upload_dir, "temp", f"voice_{uuid.uuid4()}{ext}")
    os.makedirs(os.path.dirname(temp_path), exist_ok=True)

    try:
        content = await audio.read()
        if len(content) < 1000:
            raise HTTPException(400, "Audio too short — please speak for at least 1 second")

        async with aiofiles.open(temp_path, "wb") as f:
            await f.write(content)

        result = await transcribe_audio(temp_path)
        text = result.get("text", "").strip()

        if not text:
            raise HTTPException(400, "Could not transcribe audio — please try again")

        return {"text": text, "language": result.get("language", "en")}

    finally:
        # Cleanup temp file
        try:
            if os.path.exists(temp_path):
                os.remove(temp_path)
        except Exception:
            pass