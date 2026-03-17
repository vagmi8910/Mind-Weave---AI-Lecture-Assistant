from fastapi import APIRouter, Depends, HTTPException
from bson import ObjectId
from app.core.security import get_current_user
from app.core.database import get_database
from app.models.schemas import StudyPlanRequest
from app.services.groq_service import generate_study_plan

router = APIRouter(prefix="/planner", tags=["Study Planner"])


@router.post("/generate")
async def generate_plan(
    req: StudyPlanRequest,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    """Generate a personalized weekly study plan"""
    if not req.lecture_ids:
        raise HTTPException(400, "Please provide at least one lecture")

    lectures_info = []
    for lid in req.lecture_ids:
        try:
            doc = await db.lectures.find_one(
                {"_id": ObjectId(lid), "user_id": current_user["id"]},
                {"title": 1, "duration_seconds": 1, "topics": 1, "key_points": 1}
            )
            if doc:
                duration_mins = int(doc.get("duration_seconds", 0) / 60)
                lectures_info.append({
                    "title": doc.get("title", "Untitled"),
                    "duration": f"{duration_mins} minutes" if duration_mins else "unknown",
                    "topics": [t.get("title", "") for t in doc.get("topics", [])[:5]]
                })
        except Exception:
            pass

    if not lectures_info:
        raise HTTPException(404, "No valid lectures found")

    total_content_hours = sum(
        int(l.get("duration", "0 minutes").split()[0]) / 60
        for l in lectures_info
        if l.get("duration") and l["duration"] != "unknown"
    )

    plan_data = await generate_study_plan(lectures_info, req.days, req.hours_per_day)

    return {
        "plan": plan_data.get("plan", []),
        "total_content_hours": round(total_content_hours, 1),
        "recommendations": plan_data.get("recommendations", []),
        "days": req.days,
        "hours_per_day": req.hours_per_day
    }
