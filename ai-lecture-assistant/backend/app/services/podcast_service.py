import edge_tts
import os
import re
import logging
import uuid
from typing import List, Tuple

# Inject the exact winget FFmpeg binary path into the system PATH
# so pydub finds both ffmpeg.exe and ffprobe.exe successfully.
WINGET_FFMPEG_DIR = r"C:\Users\pc\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-8.1-full_build\bin"
os.environ["PATH"] = WINGET_FFMPEG_DIR + os.pathsep + os.environ.get("PATH", "")

from pydub import AudioSegment

logger = logging.getLogger(__name__)

# Edge-tts voices for each language and host
# We provide two distinct neural voices per language (Host1 and Host2)
VOICE_VARIANTS = {
    "english": ["en-US-ChristopherNeural", "en-US-JennyNeural"],
    "hindi":   ["hi-IN-MadhurNeural", "hi-IN-SwaraNeural"],
    "kannada": ["kn-IN-GaganNeural", "kn-IN-SapnaNeural"],
    "tamil":   ["ta-IN-ValluvarNeural", "ta-IN-PallaviNeural"],
}


def parse_podcast_script(script: str) -> List[Tuple[str, str]]:
    """
    Parse podcast script into list of (speaker, text) tuples.
    Handles formats: 'Host1: text', 'Host 1: text', '**Host1**: text'
    """
    lines = []
    for line in script.strip().split('\n'):
        line = line.strip()
        if not line:
            continue

        # Remove markdown bold
        line = re.sub(r'\*\*', '', line)

        # Match Host1/Host2 pattern
        match = re.match(r'^(Host\s*[12])\s*:\s*(.+)$', line, re.IGNORECASE)
        if match:
            speaker = match.group(1).replace(' ', '').lower()  # host1 or host2
            text    = match.group(2).strip()
            if text:
                lines.append((speaker, text))

    return lines


async def generate_podcast_audio(
    script: str,
    language: str,
    output_dir: str,
    lecture_id: str
) -> str:
    """
    Convert podcast script to audio MP3.
    Returns path to the generated MP3 file.
    """
    os.makedirs(output_dir, exist_ok=True)

    variants  = VOICE_VARIANTS.get(language, ["en-US-ChristopherNeural", "en-US-JennyNeural"])

    lines = parse_podcast_script(script)
    if not lines:
        raise Exception("Could not parse podcast script — no Host1/Host2 lines found")

    logger.info(f"Generating podcast: {len(lines)} lines, language={language}")

    segments = []
    temp_files = []

    try:
        for i, (speaker, text) in enumerate(lines):
            # Choose voice variant based on speaker
            voice = variants[0] if speaker == "host1" else variants[1]

            temp_path = os.path.join(output_dir, f"seg_{i}_{uuid.uuid4().hex[:6]}.mp3")
            temp_files.append(temp_path)

            try:
                communicate = edge_tts.Communicate(text, voice)
                await communicate.save(temp_path)

                seg = AudioSegment.from_mp3(temp_path)

                # Add small pause between lines
                pause = AudioSegment.silent(duration=400)
                segments.append(seg + pause)

            except Exception as e:
                logger.warning(f"TTS failed for line {i}: {e}")
                # Add silence as fallback so podcast doesn't break
                segments.append(AudioSegment.silent(duration=500))

        if not segments:
            raise Exception("No audio segments generated")

        # Combine all segments
        combined = segments[0]
        for seg in segments[1:]:
            combined += seg

        output_path = os.path.join(output_dir, f"podcast_{lecture_id}.mp3")
        combined.export(output_path, format="mp3", bitrate="128k")

        logger.info(f"✅ Podcast generated: {output_path} ({len(combined)/1000:.1f}s)")
        return output_path

    finally:
        # Cleanup temp files
        for f in temp_files:
            try:
                os.remove(f)
            except Exception:
                pass