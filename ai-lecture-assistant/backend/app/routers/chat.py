from fastapi import APIRouter, HTTPException, Depends
from bson import ObjectId
from datetime import datetime
import uuid
from app.core.security import get_current_user
from app.core.database import get_database
from app.models.schemas import ChatMessage
from app.services import groq_service
from app.services.vector_service import get_context_for_chat

router = APIRouter(prefix="/chat", tags=["Chat"])


@router.post("/")
async def chat(
    msg: ChatMessage,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """RAG chatbot - answer questions about a lecture"""
    # Verify lecture belongs to user
    lecture = await db.lectures.find_one({
        "_id": ObjectId(msg.lecture_id),
        "user_id": current_user["id"]
    })
    if not lecture:
        raise HTTPException(404, "Lecture not found")
    if lecture.get("status") != "completed":
        raise HTTPException(400, "Lecture is still being processed")

    # Get relevant context via vector search (RAG)
    context = await get_context_for_chat(msg.lecture_id, msg.message, top_k=5)

    # Fallback to transcript snippet if no vector results
    if not context and lecture.get("transcript"):
        context = lecture["transcript"][:3000]

    if not context:
        raise HTTPException(400, "No content available for this lecture")

    # Get recent chat history for context
    history_cursor = db.chat_history.find(
        {"lecture_id": msg.lecture_id, "user_id": current_user["id"]},
        sort=[("created_at", -1)],
        limit=4
    )
    history = []
    async for h in history_cursor:
        history.append({"message": h["message"], "answer": h["answer"]})
    history.reverse()

    # Generate answer
    answer = await groq_service.chat_with_context(
        question=msg.message,
        context=context,
        history=history,
        language=msg.language.value
    )

    # Save to history
    message_id = str(uuid.uuid4())
    await db.chat_history.insert_one({
        "message_id": message_id,
        "lecture_id": msg.lecture_id,
        "user_id": current_user["id"],
        "message": msg.message,
        "answer": answer,
        "created_at": datetime.utcnow()
    })

    return {
        "answer": answer,
        "message_id": message_id,
        "sources": [context[:200] + "..."] if context else []
    }


@router.get("/history/{lecture_id}")
async def get_chat_history(
    lecture_id: str,
    limit: int = 50,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Get chat history for a lecture"""
    cursor = db.chat_history.find(
        {"lecture_id": lecture_id, "user_id": current_user["id"]}
    ).sort("created_at", 1).limit(limit)

    history = []
    async for h in cursor:
        history.append({
            "id": str(h["_id"]),
            "message_id": h.get("message_id"),
            "message": h["message"],
            "answer": h["answer"],
            "created_at": h["created_at"].isoformat()
        })

    return {"history": history}


@router.delete("/history/{lecture_id}")
async def clear_chat_history(
    lecture_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Clear chat history for a lecture"""
    result = await db.chat_history.delete_many({
        "lecture_id": lecture_id,
        "user_id": current_user["id"]
    })
    return {"deleted": result.deleted_count}


@router.post("/simplify")
async def simplify_concept(
    data: dict,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Simplify a highlighted piece of text"""
    text = data.get("text", "").strip()
    lecture_id = data.get("lecture_id")

    if not text or len(text) < 3:
        raise HTTPException(400, "Please provide text to simplify")

    context = ""
    if lecture_id:
        lecture = await db.lectures.find_one({
            "_id": ObjectId(lecture_id),
            "user_id": current_user["id"]
        })
        if lecture and lecture.get("short_summary"):
            context = lecture["short_summary"]

    result = await groq_service.simplify_concept(text, context)
    return {
        "original": text,
        "simplified": result.get("simplified", ""),
        "analogy": result.get("analogy", ""),
        "examples": result.get("examples", [])
    }
