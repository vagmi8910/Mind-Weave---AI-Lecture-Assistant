from fastapi import APIRouter, Depends, Query
from bson import ObjectId
from app.core.security import get_current_user
from app.core.database import get_database
from app.services.vector_service import search_all_lectures
from app.services.groq_service import smart_search

router = APIRouter(prefix="/search", tags=["Search"])


@router.get("/")
async def search(
    q: str = Query(..., min_length=2),
    limit: int = Query(5, ge=1, le=20),
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Smart semantic search across all user lectures"""
    user_id = current_user["id"]

    # Get all completed lecture IDs for user
    cursor = db.lectures.find(
        {"user_id": user_id, "status": "completed"},
        {"_id": 1, "title": 1, "file_type": 1, "short_summary": 1, "transcript": 1}
    )
    lectures = []
    lecture_map = {}
    async for doc in cursor:
        lid = str(doc["_id"])
        lectures.append({
            "id": lid,
            "title": doc.get("title", "Untitled"),
            "file_type": doc.get("file_type", ""),
            "short_summary": doc.get("short_summary", ""),
            "transcript": doc.get("transcript", "")
        })
        lecture_map[lid] = doc

    if not lectures:
        return {"results": [], "query": q}

    # Vector search across all lectures
    vector_results = await search_all_lectures(
        [l["id"] for l in lectures], q, top_k=limit
    )

    # Build enriched results
    results = []
    seen_lectures = set()

    for vr in vector_results:
        lid = vr["lecture_id"]
        if lid in lecture_map:
            doc = lecture_map[lid]
            results.append({
                "lecture_id": lid,
                "lecture_title": doc.get("title", "Untitled"),
                "file_type": doc.get("file_type", ""),
                "snippet": vr["chunk"][:300] + "..." if len(vr["chunk"]) > 300 else vr["chunk"],
                "relevance_score": round(vr["score"], 3),
                "section": None
            })
            seen_lectures.add(lid)

    # If few vector results, fallback to MongoDB text search
    if len(results) < 3:
        text_cursor = db.lectures.find(
            {
                "user_id": user_id,
                "status": "completed",
                "$text": {"$search": q}
            },
            {"score": {"$meta": "textScore"}, "title": 1, "file_type": 1, "short_summary": 1}
        ).sort([("score", {"$meta": "textScore"})]).limit(limit)

        async for doc in text_cursor:
            lid = str(doc["_id"])
            if lid not in seen_lectures:
                results.append({
                    "lecture_id": lid,
                    "lecture_title": doc.get("title", "Untitled"),
                    "file_type": doc.get("file_type", ""),
                    "snippet": doc.get("short_summary", "")[:300],
                    "relevance_score": 0.5,
                    "section": None
                })

    results = results[:limit]

    return {
        "results": results,
        "query": q,
        "total": len(results)
    }
