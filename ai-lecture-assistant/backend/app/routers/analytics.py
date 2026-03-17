from fastapi import APIRouter, Depends
from bson import ObjectId
from datetime import datetime, timedelta
from collections import defaultdict
from app.core.security import get_current_user
from app.core.database import get_database

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/")
async def get_analytics(
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Get full learning analytics for current user"""
    user_id = current_user["id"]

    # Total lectures
    total_lectures = await db.lectures.count_documents({
        "user_id": user_id,
        "status": "completed"
    })

    # Total hours (from duration_seconds)
    pipeline = [
        {"$match": {"user_id": user_id, "status": "completed"}},
        {"$group": {"_id": None, "total_seconds": {"$sum": "$duration_seconds"}}}
    ]
    duration_result = await db.lectures.aggregate(pipeline).to_list(1)
    total_seconds = duration_result[0]["total_seconds"] if duration_result else 0
    total_hours = round(total_seconds / 3600, 1)

    # Quizzes taken
    quizzes_taken = await db.quiz_results.count_documents({"user_id": user_id})

    # Average quiz score
    quiz_pipeline = [
        {"$match": {"user_id": user_id}},
        {"$group": {"_id": None, "avg_score": {"$avg": "$percentage"}}}
    ]
    quiz_result = await db.quiz_results.aggregate(quiz_pipeline).to_list(1)
    avg_quiz_score = round(quiz_result[0]["avg_score"], 1) if quiz_result else 0

    # Weekly progress (last 7 weeks)
    weekly_progress = []
    for i in range(6, -1, -1):
        week_start = datetime.utcnow() - timedelta(weeks=i + 1)
        week_end = datetime.utcnow() - timedelta(weeks=i)
        count = await db.lectures.count_documents({
            "user_id": user_id,
            "status": "completed",
            "created_at": {"$gte": week_start, "$lt": week_end}
        })
        weekly_progress.append({
            "week": f"Week {7 - i}",
            "lectures": count,
            "label": week_start.strftime("%b %d")
        })

    # File type breakdown
    type_pipeline = [
        {"$match": {"user_id": user_id, "status": "completed"}},
        {"$group": {"_id": "$file_type", "count": {"$sum": 1}}}
    ]
    type_result = await db.lectures.aggregate(type_pipeline).to_list(10)
    file_type_breakdown = {item["_id"]: item["count"] for item in type_result}

    # Recent activity (last 10 lectures)
    recent_cursor = db.lectures.find(
        {"user_id": user_id},
        {"title": 1, "file_type": 1, "status": 1, "created_at": 1, "duration_seconds": 1}
    ).sort("created_at", -1).limit(10)

    recent_activity = []
    async for doc in recent_cursor:
        recent_activity.append({
            "id": str(doc["_id"]),
            "title": doc.get("title", "Untitled"),
            "file_type": doc.get("file_type"),
            "status": doc.get("status"),
            "created_at": doc["created_at"].isoformat() if doc.get("created_at") else None,
            "duration_seconds": doc.get("duration_seconds", 0)
        })

    # Daily activity (last 30 days)
    daily_activity = []
    for i in range(29, -1, -1):
        day = datetime.utcnow() - timedelta(days=i)
        day_start = day.replace(hour=0, minute=0, second=0, microsecond=0)
        day_end = day_start + timedelta(days=1)
        count = await db.lectures.count_documents({
            "user_id": user_id,
            "created_at": {"$gte": day_start, "$lt": day_end}
        })
        daily_activity.append({
            "date": day_start.strftime("%Y-%m-%d"),
            "label": day_start.strftime("%b %d"),
            "count": count
        })

    # Quiz performance over time
    quiz_history_cursor = db.quiz_results.find(
        {"user_id": user_id}
    ).sort("submitted_at", -1).limit(10)

    quiz_history = []
    async for q in quiz_history_cursor:
        quiz_history.append({
            "percentage": q.get("percentage", 0),
            "date": q["submitted_at"].strftime("%b %d") if q.get("submitted_at") else "",
            "score": q.get("score", 0),
            "total": q.get("total", 0)
        })
    quiz_history.reverse()

    return {
        "total_lectures": total_lectures,
        "total_hours": total_hours,
        "quizzes_taken": quizzes_taken,
        "avg_quiz_score": avg_quiz_score,
        "weekly_progress": weekly_progress,
        "file_type_breakdown": file_type_breakdown,
        "recent_activity": recent_activity,
        "daily_activity": daily_activity,
        "quiz_history": quiz_history
    }


@router.get("/history")
async def get_history(
    skip: int = 0,
    limit: int = 20,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Get user's full activity history"""
    user_id = current_user["id"]

    lectures_cursor = db.lectures.find(
        {"user_id": user_id},
        {"title": 1, "file_type": 1, "status": 1, "created_at": 1,
         "short_summary": 1, "duration_seconds": 1}
    ).sort("created_at", -1).skip(skip).limit(limit)

    lectures = []
    async for doc in lectures_cursor:
        lectures.append({
            "id": str(doc["_id"]),
            "title": doc.get("title", "Untitled"),
            "file_type": doc.get("file_type"),
            "status": doc.get("status"),
            "created_at": doc["created_at"].isoformat() if doc.get("created_at") else None,
            "short_summary": doc.get("short_summary", "")[:200] if doc.get("short_summary") else "",
            "duration_seconds": doc.get("duration_seconds", 0)
        })

    total = await db.lectures.count_documents({"user_id": user_id})
    return {"lectures": lectures, "total": total}
