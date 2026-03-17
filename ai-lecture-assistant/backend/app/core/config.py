from pydantic_settings import BaseSettings
from functools import lru_cache
import os


class Settings(BaseSettings):
    mongodb_url: str = "mongodb://localhost:27017"
    database_name: str = "ai_lecture_assistant"
    secret_key: str = "change-this-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440
    groq_api_key: str = ""
    upload_dir: str = "./uploads"
    max_file_size_mb: int = 500
    whisper_model: str = "base"
    embedding_model: str = "all-MiniLM-L6-v2"

    class Config:
        env_file = ".env"


@lru_cache()
def get_settings():
    return Settings()


settings = get_settings()

# Ensure upload directories exist
for subdir in ["videos", "audio", "documents", "temp"]:
    os.makedirs(os.path.join(settings.upload_dir, subdir), exist_ok=True)
