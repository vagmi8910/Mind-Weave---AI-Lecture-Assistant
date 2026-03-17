import asyncio
import os
import logging
from datetime import datetime
from bson import ObjectId
from app.core.database import get_database
from app.services import groq_service, whisper_service, document_service, vector_service, youtube_service
from app.core.config import settings

logger = logging.getLogger(__name__)


async def process_lecture_async(lecture_id: str, file_type: str, language: str = "english"):
    """
    Main processing pipeline - runs in background.
    Steps: Extract text/transcript -> Summarize -> Index for RAG
    """
    db = get_database()
    oid = ObjectId(lecture_id)

    async def update_status(status: str, error: str = None):
        update = {"status": status, "updated_at": datetime.utcnow()}
        if error:
            update["error_message"] = error
        await db.lectures.update_one({"_id": oid}, {"$set": update})

    try:
        await update_status("processing")
        lecture = await db.lectures.find_one({"_id": oid})
        if not lecture:
            raise Exception("Lecture not found")

        text = ""
        duration_seconds = 0
        extra_data = {}

        # ── Step 1: Extract content ─────────────────────────────────────────
        if file_type in ["video", "audio"]:
            logger.info(f"[{lecture_id}] Transcribing {file_type}...")
            file_path = lecture.get("file_path")

            if file_type == "video":
                result = await whisper_service.transcribe_video(
                    file_path, os.path.join(settings.upload_dir, "temp")
                )
            else:
                result = await whisper_service.transcribe_audio(file_path)

            text = result["text"]
            duration_seconds = result.get("duration_seconds", 0)
            extra_data["segments"] = result.get("segments", [])

            await db.lectures.update_one(
                {"_id": oid},
                {"$set": {
                    "transcript": text,
                    "duration_seconds": duration_seconds,
                    "segments": extra_data["segments"]
                }}
            )

        elif file_type == "youtube":
            logger.info(f"[{lecture_id}] Downloading YouTube video...")
            url = lecture.get("youtube_url")
            yt_data = youtube_service.download_youtube_audio(
                url, os.path.join(settings.upload_dir, "temp")
            )
            result = await whisper_service.transcribe_audio(yt_data["audio_path"])
            text = result["text"]
            duration_seconds = result.get("duration_seconds", yt_data["duration_seconds"])
            extra_data["segments"] = result.get("segments", [])

            # Update title with real YouTube title
            title_update = {}
            if not lecture.get("title") or "YouTube Video" in lecture.get("title", ""):
                title_update["title"] = yt_data["title"]

            await db.lectures.update_one(
                {"_id": oid},
                {"$set": {
                    "transcript": text,
                    "duration_seconds": duration_seconds,
                    "segments": extra_data["segments"],
                    "youtube_thumbnail": yt_data.get("thumbnail"),
                    **title_update
                }}
            )

            # Cleanup downloaded audio
            try:
                os.remove(yt_data["audio_path"])
            except Exception:
                pass

        else:  # document types: pdf, docx, pptx
            logger.info(f"[{lecture_id}] Parsing document ({file_type})...")
            file_path = lecture.get("file_path")
            file_name = lecture.get("file_name", "")
            ext = file_name.rsplit(".", 1)[-1] if "." in file_name else file_type
            doc_data = document_service.parse_document(file_path, ext)
            text = doc_data["text"]
            extra_data = {k: v for k, v in doc_data.items() if k != "text"}

            await db.lectures.update_one(
                {"_id": oid},
                {"$set": {"transcript": text, "doc_metadata": extra_data}}
            )

        if not text or len(text.strip()) < 50:
            raise Exception("Could not extract meaningful content from the file")

        # ── Step 2: AI Processing in parallel ───────────────────────────────
        logger.info(f"[{lecture_id}] Running AI analysis...")

        short_summary, detailed_summary, key_points, topics, notes, knowledge_graph = await asyncio.gather(
            groq_service.generate_short_summary(text, language),
            groq_service.generate_detailed_summary(text, language),
            groq_service.generate_key_points(text, language),
            groq_service.generate_topics(text, language),
            groq_service.generate_notes(text, language),
            groq_service.extract_knowledge_graph(text),
            return_exceptions=True
        )

        # Handle exceptions from gather
        def safe(val, default):
            return val if not isinstance(val, Exception) else default

        # ── Step 3: Timestamps ───────────────────────────────────────────────
        # Use REAL Whisper segments for accurate timestamps (not AI guessing)
        timestamps = []
        if extra_data.get("segments"):
            seen_minutes = set()
            for seg in extra_data["segments"]:
                minute = int(seg["start"] // 60)
                if minute not in seen_minutes:
                    seen_minutes.add(minute)
                    timestamps.append({
                        "time": seg["time_label"],
                        "seconds": float(seg["start"]),
                        "topic": seg["text"][:80].strip()
                    })
            logger.info(f"[{lecture_id}] Built {len(timestamps)} real timestamps from Whisper segments")
        elif duration_seconds > 0:
            # Fallback to AI only for documents (no audio segments)
            try:
                timestamps = await groq_service.generate_timestamps(text, duration_seconds, language)
                logger.info(f"[{lecture_id}] Generated {len(timestamps)} AI timestamps")
            except Exception as e:
                logger.warning(f"Timestamps failed: {e}")

        # ── Step 4: Save all results ─────────────────────────────────────────
        await db.lectures.update_one(
            {"_id": oid},
            {"$set": {
                "short_summary":   safe(short_summary, ""),
                "detailed_summary": safe(detailed_summary, ""),
                "key_points":      safe(key_points, []),
                "topics":          safe(topics, []),
                "timestamps":      timestamps,
                "notes":           safe(notes, {}),
                "knowledge_graph": safe(knowledge_graph, []),
                "status":          "completed",
                "updated_at":      datetime.utcnow()
            }}
        )

        # ── Step 5: Build vector index for RAG ──────────────────────────────
        logger.info(f"[{lecture_id}] Building vector index...")
        await vector_service.build_lecture_index(lecture_id, text)

        # ── Step 6: Generate quiz ────────────────────────────────────────────
        logger.info(f"[{lecture_id}] Generating quiz...")
        try:
            quiz_questions = await groq_service.generate_quiz(text, num_questions=10, language=language)
            if quiz_questions:
                # Remove old quiz if exists then insert new one
                await db.quizzes.delete_many({"lecture_id": lecture_id})
                await db.quizzes.insert_one({
                    "lecture_id": lecture_id,
                    "user_id": str(lecture["user_id"]),
                    "questions": quiz_questions,
                    "created_at": datetime.utcnow()
                })
                logger.info(f"[{lecture_id}] Quiz saved: {len(quiz_questions)} questions")
        except Exception as e:
            logger.warning(f"Quiz generation failed: {e}")

        logger.info(f"✅ [{lecture_id}] Processing complete!")

    except Exception as e:
        logger.error(f"❌ [{lecture_id}] Processing failed: {e}")
        await update_status("failed", str(e))