from fastapi import APIRouter, HTTPException, Depends, status
from datetime import datetime
from bson import ObjectId
from app.models.schemas import UserSignup, UserLogin, TokenResponse
from app.core.security import get_password_hash, verify_password, create_access_token, get_current_user
from app.core.database import get_database

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/signup", response_model=TokenResponse, status_code=201)
async def signup(user_data: UserSignup, db=Depends(get_database)):
    # Check if email already exists
    existing = await db.users.find_one({"email": user_data.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    # Create user
    now = datetime.utcnow()
    user_doc = {
        "name": user_data.name,
        "email": user_data.email.lower(),
        "password_hash": get_password_hash(user_data.password),
        "created_at": now,
        "updated_at": now,
        "total_study_hours": 0.0,
        "quizzes_completed": 0,
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)

    token = create_access_token({"sub": user_id})
    return TokenResponse(
        access_token=token,
        user={
            "id": user_id,
            "name": user_data.name,
            "email": user_data.email.lower(),
            "created_at": now.isoformat()
        }
    )


@router.post("/login", response_model=TokenResponse)
async def login(credentials: UserLogin, db=Depends(get_database)):
    user = await db.users.find_one({"email": credentials.email.lower()})
    if not user or not verify_password(credentials.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )

    user_id = str(user["_id"])
    token = create_access_token({"sub": user_id})

    return TokenResponse(
        access_token=token,
        user={
            "id": user_id,
            "name": user["name"],
            "email": user["email"],
            "created_at": user["created_at"].isoformat() if user.get("created_at") else None
        }
    )


@router.get("/me")
async def get_me(current_user=Depends(get_current_user)):
    return {
        "id": current_user["id"],
        "name": current_user["name"],
        "email": current_user["email"],
        "created_at": current_user.get("created_at"),
        "total_study_hours": current_user.get("total_study_hours", 0),
    }


@router.put("/profile")
async def update_profile(
    data: dict,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    allowed_fields = {"name"}
    update_data = {k: v for k, v in data.items() if k in allowed_fields}
    update_data["updated_at"] = datetime.utcnow()

    await db.users.update_one(
        {"_id": ObjectId(current_user["id"])},
        {"$set": update_data}
    )
    return {"message": "Profile updated"}
