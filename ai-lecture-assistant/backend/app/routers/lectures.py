from fastapi import APIRouter, HTTPException, Depends, Query
from bson import ObjectId
from typing import List, Optional
from app.core.security import get_current_user
from app.core.database import get_database
from app.models.schemas import SummaryRequest, Language
from app.services import groq_service

router = APIRouter(prefix="/lectures", tags=["Lectures"])


def serialize_lecture(doc: dict) -> dict:
    doc["id"] = str(doc["_id"])
    del doc["_id"]
    if "created_at" in doc:
        doc["created_at"] = doc["created_at"].isoformat()
    if "updated_at" in doc and doc["updated_at"]:
        doc["updated_at"] = doc["updated_at"].isoformat()
    return doc


@router.get("/")
async def list_lectures(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    status: Optional[str] = None,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Get all lectures for current user"""
    query = {"user_id": current_user["id"]}
    if status:
        query["status"] = status

    cursor = db.lectures.find(query).sort("created_at", -1).skip(skip).limit(limit)
    lectures = []
    async for doc in cursor:
        lectures.append(serialize_lecture(doc))

    total = await db.lectures.count_documents(query)
    return {"lectures": lectures, "total": total, "skip": skip, "limit": limit}


@router.get("/{lecture_id}")
async def get_lecture(
    lecture_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Get a single lecture with all data"""
    try:
        doc = await db.lectures.find_one({
            "_id": ObjectId(lecture_id),
            "user_id": current_user["id"]
        })
    except Exception:
        raise HTTPException(400, "Invalid lecture ID")

    if not doc:
        raise HTTPException(404, "Lecture not found")

    return serialize_lecture(doc)


@router.get("/{lecture_id}/status")
async def get_lecture_status(
    lecture_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Poll processing status"""
    try:
        doc = await db.lectures.find_one(
            {"_id": ObjectId(lecture_id), "user_id": current_user["id"]},
            {"status": 1, "error_message": 1, "title": 1, "updated_at": 1}
        )
    except Exception:
        raise HTTPException(400, "Invalid lecture ID")

    if not doc:
        raise HTTPException(404, "Lecture not found")

    return {
        "lecture_id": lecture_id,
        "status": doc.get("status"),
        "error_message": doc.get("error_message"),
        "title": doc.get("title"),
        "updated_at": doc.get("updated_at").isoformat() if doc.get("updated_at") else None
    }


@router.post("/{lecture_id}/regenerate-summary")
async def regenerate_summary(
    lecture_id: str,
    req: SummaryRequest,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Regenerate summary in a different language"""
    doc = await db.lectures.find_one({
        "_id": ObjectId(lecture_id),
        "user_id": current_user["id"]
    })
    if not doc:
        raise HTTPException(404, "Lecture not found")
    if not doc.get("transcript"):
        raise HTTPException(400, "Lecture has no transcript yet")

    text = doc["transcript"]
    lang = req.language.value

    short = await groq_service.generate_short_summary(text, lang)
    detailed = await groq_service.generate_detailed_summary(text, lang)
    key_points = await groq_service.generate_key_points(text, lang)
    topics = await groq_service.generate_topics(text, lang)

    await db.lectures.update_one(
        {"_id": ObjectId(lecture_id)},
        {"$set": {
            "short_summary": short,
            "detailed_summary": detailed,
            "key_points": key_points,
            "topics": topics,
            "language": lang
        }}
    )

    return {
        "short_summary": short,
        "detailed_summary": detailed,
        "key_points": key_points,
        "topics": topics
    }


@router.post("/{lecture_id}/regenerate-notes")
async def regenerate_notes(
    lecture_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    doc = await db.lectures.find_one({
        "_id": ObjectId(lecture_id),
        "user_id": current_user["id"]
    })
    if not doc or not doc.get("transcript"):
        raise HTTPException(404, "Lecture transcript not found")

    notes = await groq_service.generate_notes(doc["transcript"])
    await db.lectures.update_one(
        {"_id": ObjectId(lecture_id)},
        {"$set": {"notes": notes}}
    )
    return {"notes": notes}


@router.post("/{lecture_id}/regenerate-knowledge-graph")
async def regenerate_knowledge_graph(
    lecture_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    doc = await db.lectures.find_one({
        "_id": ObjectId(lecture_id),
        "user_id": current_user["id"]
    })
    if not doc or not doc.get("transcript"):
        raise HTTPException(404, "Lecture transcript not found")

    kg = await groq_service.extract_knowledge_graph(doc["transcript"])
    await db.lectures.update_one(
        {"_id": ObjectId(lecture_id)},
        {"$set": {"knowledge_graph": kg}}
    )
    return {"knowledge_graph": kg}
