from fastapi import APIRouter, HTTPException, Depends
from bson import ObjectId
from datetime import datetime
from typing import List
from app.core.security import get_current_user
from app.core.database import get_database
from app.models.schemas import QuizSubmission
from app.services import groq_service
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/quiz", tags=["Quiz"])


@router.get("/{lecture_id}")
async def get_quiz(
    lecture_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    quiz = await db.quizzes.find_one({"lecture_id": lecture_id, "user_id": current_user["id"]})
    if not quiz:
        raise HTTPException(404, "Quiz not found. Try regenerating it.")
    quiz["id"] = str(quiz["_id"])
    del quiz["_id"]
    if "created_at" in quiz:
        quiz["created_at"] = quiz["created_at"].isoformat()
    return quiz


@router.post("/{lecture_id}/regenerate")
async def regenerate_quiz(
    lecture_id: str,
    num_questions: int = 10,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    lecture = await db.lectures.find_one({
        "_id": ObjectId(lecture_id),
        "user_id": current_user["id"]
    })
    if not lecture:
        raise HTTPException(404, "Lecture not found")
    if not lecture.get("transcript"):
        raise HTTPException(400, "Lecture has no transcript yet — wait for processing to complete")

    lang = lecture.get("language", "english")
    logger.info(f"Generating quiz for lecture {lecture_id} in language: {lang}")

    try:
        questions = await groq_service.generate_quiz(
            lecture["transcript"], num_questions, language=lang
        )
    except Exception as e:
        logger.error(f"Quiz generation error: {e}")
        raise HTTPException(500, f"Quiz generation failed: {str(e)}")

    if not questions:
        # Fallback: try again in English if language caused parse issues
        logger.warning(f"Quiz empty for lang={lang}, retrying in English")
        try:
            questions = await groq_service.generate_quiz(
                lecture["transcript"], num_questions, language="english"
            )
        except Exception as e:
            raise HTTPException(500, f"Quiz generation failed: {str(e)}")

    if not questions:
        raise HTTPException(500, "Could not generate quiz questions. Please try again.")

    now = datetime.utcnow()
    await db.quizzes.delete_many({"lecture_id": lecture_id, "user_id": current_user["id"]})
    result = await db.quizzes.insert_one({
        "lecture_id": lecture_id,
        "user_id": current_user["id"],
        "questions": questions,
        "language": lang,
        "created_at": now
    })

    return {
        "id": str(result.inserted_id),
        "lecture_id": lecture_id,
        "questions": questions,
        "created_at": now.isoformat()
    }


@router.post("/submit")
async def submit_quiz(
    submission: QuizSubmission,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    quiz = await db.quizzes.find_one({"_id": ObjectId(submission.quiz_id)})
    if not quiz:
        raise HTTPException(404, "Quiz not found")

    questions = quiz["questions"]
    answers   = submission.answers

    if len(answers) != len(questions):
        raise HTTPException(400, f"Expected {len(questions)} answers, got {len(answers)}")

    score    = 0
    feedback = []
    for i, (q, user_ans) in enumerate(zip(questions, answers)):
        correct    = q["correct_answer"]
        is_correct = user_ans == correct
        if is_correct:
            score += 1
        feedback.append({
            "question_index": i,
            "question":       q["question"],
            "user_answer":    user_ans,
            "correct_answer": correct,
            "is_correct":     is_correct,
            "explanation":    q.get("explanation", "")
        })

    percentage = (score / len(questions)) * 100

    await db.quiz_results.insert_one({
        "quiz_id":      submission.quiz_id,
        "lecture_id":   quiz["lecture_id"],
        "user_id":      current_user["id"],
        "score":        score,
        "total":        len(questions),
        "percentage":   percentage,
        "submitted_at": datetime.utcnow()
    })

    await db.users.update_one(
        {"_id": ObjectId(current_user["id"])},
        {"$inc": {"quizzes_completed": 1}}
    )

    return {
        "quiz_id":    submission.quiz_id,
        "score":      score,
        "total":      len(questions),
        "percentage": round(percentage, 1),
        "feedback":   feedback
    }


@router.get("/results/{lecture_id}")
async def get_quiz_results(
    lecture_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    cursor = db.quiz_results.find({
        "lecture_id": lecture_id,
        "user_id":    current_user["id"]
    }).sort("submitted_at", -1)

    results = []
    async for r in cursor:
        r["id"] = str(r["_id"])
        del r["_id"]
        if "submitted_at" in r:
            r["submitted_at"] = r["submitted_at"].isoformat()
        results.append(r)

    return {"results": results}