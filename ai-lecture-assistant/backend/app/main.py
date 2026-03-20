from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
import logging
import os

from app.core.database import connect_to_mongo, close_mongo_connection
from app.core.config import settings
from app.routers import auth, upload, lectures, quiz, chat, analytics, search, planner, voice, podcast

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s"
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("🚀 Starting AI Lecture Assistant API...")
    await connect_to_mongo()
    yield
    logger.info("Shutting down...")
    await close_mongo_connection()


app = FastAPI(
    title="AI Lecture Assistant API",
    description="Production-ready AI-powered learning platform",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs(settings.upload_dir, exist_ok=True)
app.mount("/files", StaticFiles(directory=settings.upload_dir), name="files")

app.include_router(auth.router,      prefix="/api")
app.include_router(upload.router,    prefix="/api")
app.include_router(lectures.router,  prefix="/api")
app.include_router(quiz.router,      prefix="/api")
app.include_router(chat.router,      prefix="/api")
app.include_router(analytics.router, prefix="/api")
app.include_router(search.router,    prefix="/api")
app.include_router(planner.router,   prefix="/api")
app.include_router(voice.router,     prefix="/api")
app.include_router(podcast.router,   prefix="/api")


@app.get("/")
async def root():
    return {"message": "AI Lecture Assistant API", "version": "1.0.0", "status": "running"}


@app.get("/health")
async def health():
    return {"status": "healthy"}