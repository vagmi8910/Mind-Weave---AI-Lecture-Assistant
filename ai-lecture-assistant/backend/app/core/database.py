from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import settings
import logging

logger = logging.getLogger(__name__)

client: AsyncIOMotorClient = None
database = None


async def connect_to_mongo():
    global client, database
    try:
        client = AsyncIOMotorClient(settings.mongodb_url)
        database = client[settings.database_name]
        await client.admin.command("ping")
        logger.info(f"✅ Connected to MongoDB: {settings.database_name}")
        await create_indexes()
    except Exception as e:
        logger.error(f"❌ MongoDB connection failed: {e}")
        raise


async def close_mongo_connection():
    global client
    if client:
        client.close()
        logger.info("MongoDB connection closed")


async def create_indexes():
    """Create database indexes for performance"""
    try:
        # Users
        await database.users.create_index("email", unique=True)

        # Lectures — basic indexes
        await database.lectures.create_index("user_id")
        await database.lectures.create_index("created_at")

        # Text search index — MUST use default_language="english"
        # and language_override="search_language" (a field that doesn't exist)
        # so MongoDB never tries to use our "language" field as a language selector
        try:
            await database.lectures.drop_index("title_text_transcript_text")
        except Exception:
            pass  # index may not exist yet

        await database.lectures.create_index(
            [("title", "text"), ("transcript", "text")],
            default_language="english",
            language_override="search_lang",  # uses non-existent field → always uses english
            name="title_text_transcript_text"
        )

        # Chat & quiz
        await database.chat_history.create_index("lecture_id")
        await database.chat_history.create_index("user_id")
        await database.quizzes.create_index("lecture_id")

        logger.info("✅ Database indexes created")
    except Exception as e:
        logger.warning(f"Index creation warning: {e}")


def get_database():
    return database