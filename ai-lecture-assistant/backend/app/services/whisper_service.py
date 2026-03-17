from faster_whisper import WhisperModel
import os
import logging
from app.core.config import settings

logger = logging.getLogger(__name__)

_model = None


def get_whisper_model():
    global _model
    if _model is None:
        logger.info(f"Loading Whisper model: {settings.whisper_model}")
        _model = WhisperModel(settings.whisper_model, device="cpu", compute_type="int8")
        logger.info("✅ Whisper model loaded")
    return _model


async def transcribe_audio(audio_path: str) -> dict:
    """
    Transcribe audio file using faster-whisper.
    Supports: mp3, wav, m4a, webm, opus, ogg, flac
    """
    try:
        if not os.path.exists(audio_path):
            raise Exception(f"Audio file not found: {audio_path}")

        file_size = os.path.getsize(audio_path)
        logger.info(f"Transcribing: {audio_path} ({file_size} bytes)")

        model = get_whisper_model()
        segments, info = model.transcribe(audio_path, beam_size=5)

        segments_list = list(segments)
        transcript = " ".join([seg.text.strip() for seg in segments_list])
        duration = segments_list[-1].end if segments_list else 0

        formatted_segments = [
            {
                "start": seg.start,
                "end": seg.end,
                "text": seg.text.strip(),
                "time_label": format_time(seg.start)
            }
            for seg in segments_list
        ]

        logger.info(f"✅ Transcription done: {len(transcript)} chars, {duration:.1f}s")
        return {
            "text": transcript,
            "segments": formatted_segments,
            "language": info.language,
            "duration_seconds": duration
        }

    except Exception as e:
        logger.error(f"Transcription error: {e}")
        raise


def format_time(seconds: float) -> str:
    minutes = int(seconds // 60)
    secs = int(seconds % 60)
    return f"{minutes:02d}:{secs:02d}"


def extract_audio_from_video(video_path: str, output_path: str) -> str:
    """Extract audio from video using ffmpeg if available, else return as-is"""
    import subprocess
    import shutil

    ffmpeg = shutil.which("ffmpeg")
    ffmpeg_path = ffmpeg or r"C:\Users\pc\.conda\envs\aias\Library\bin\ffmpeg.exe"

    if os.path.exists(ffmpeg_path):
        try:
            cmd = [ffmpeg_path, "-i", video_path, "-vn",
                   "-acodec", "libmp3lame", "-ar", "16000", "-ac", "1", "-y", output_path]
            result = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
            if result.returncode == 0:
                return output_path
        except Exception as e:
            logger.warning(f"ffmpeg extraction failed: {e}, using original file")

    # Fallback — return original file, Whisper can handle most formats
    logger.warning("ffmpeg not available — passing original video to Whisper directly")
    return video_path


async def transcribe_video(video_path: str, temp_dir: str) -> dict:
    """Extract audio from video then transcribe"""
    audio_path = os.path.join(temp_dir, "extracted_audio.mp3")
    final_path = extract_audio_from_video(video_path, audio_path)
    result = await transcribe_audio(final_path)

    # Cleanup temp file if it was actually created
    if final_path != video_path and os.path.exists(final_path):
        try:
            os.remove(final_path)
        except Exception:
            pass

    return result