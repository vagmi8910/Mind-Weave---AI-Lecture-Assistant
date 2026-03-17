import yt_dlp
import os
import logging
from typing import Dict, Any

logger = logging.getLogger(__name__)


def download_youtube_audio(url: str, output_dir: str) -> Dict[str, Any]:
    """
    Download audio from YouTube WITHOUT ffmpeg.
    Downloads raw audio (webm/m4a) which Whisper can handle directly.
    """
    try:
        logger.info(f"Downloading YouTube (no-ffmpeg mode): {url}")

        # Download best audio WITHOUT any postprocessing (no ffmpeg needed)
        ydl_opts = {
            'format': 'bestaudio/best',
            'outtmpl': os.path.join(output_dir, '%(id)s.%(ext)s'),
            'quiet': False,
            'no_warnings': False,
            # NO postprocessors = NO ffmpeg needed
        }

        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=True)
            video_id = info.get('id', 'unknown')
            title = info.get('title', 'YouTube Video')
            duration = info.get('duration', 0)
            thumbnail = info.get('thumbnail', '')
            uploader = info.get('uploader', '')

            logger.info(f"Downloaded: {video_id} — {title}")

            # Find the downloaded file (webm, m4a, opus, etc)
            audio_file = None

            # Check what yt-dlp actually downloaded
            for ext in ['webm', 'm4a', 'opus', 'ogg', 'mp3', 'wav']:
                candidate = os.path.join(output_dir, f"{video_id}.{ext}")
                if os.path.exists(candidate):
                    audio_file = candidate
                    logger.info(f"Found downloaded file: {audio_file}")
                    break

            # Fallback — scan directory
            if not audio_file:
                for f in os.listdir(output_dir):
                    if video_id in f:
                        audio_file = os.path.join(output_dir, f)
                        logger.info(f"Found via scan: {audio_file}")
                        break

            if not audio_file:
                raise Exception(f"Could not find downloaded file for video_id: {video_id}")

            logger.info(f"Using audio file: {audio_file}")

            return {
                "audio_path": audio_file,
                "title": title,
                "duration_seconds": duration,
                "thumbnail": thumbnail,
                "uploader": uploader,
                "video_id": video_id,
            }

    except Exception as e:
        logger.error(f"YouTube download error: {e}")
        raise Exception(f"Failed to download YouTube video: {e}")


def get_youtube_info(url: str) -> Dict[str, Any]:
    """Get video metadata without downloading"""
    try:
        ydl_opts = {
            'quiet': True,
            'no_warnings': True,
            'skip_download': True,
        }
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=False)
            return {
                "title": info.get('title', 'Unknown'),
                "duration_seconds": info.get('duration', 0),
                "thumbnail": info.get('thumbnail', ''),
                "uploader": info.get('uploader', ''),
                "description": info.get('description', '')[:500],
            }
    except Exception as e:
        raise Exception(f"Failed to get YouTube info: {e}")