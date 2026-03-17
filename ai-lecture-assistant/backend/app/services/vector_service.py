from sentence_transformers import SentenceTransformer
import faiss
import numpy as np
import pickle
import os
import logging
from typing import List, Dict, Any, Tuple
from app.core.config import settings

logger = logging.getLogger(__name__)

VECTOR_STORE_PATH = "./uploads/vector_stores"
os.makedirs(VECTOR_STORE_PATH, exist_ok=True)

_embedding_model = None


def get_embedding_model() -> SentenceTransformer:
    global _embedding_model
    if _embedding_model is None:
        logger.info(f"Loading embedding model: {settings.embedding_model}")
        _embedding_model = SentenceTransformer(settings.embedding_model)
        logger.info("✅ Embedding model loaded")
    return _embedding_model


def chunk_text(text: str, chunk_size: int = 500, overlap: int = 100) -> List[str]:
    """Split text into overlapping chunks"""
    words = text.split()
    chunks = []
    i = 0
    while i < len(words):
        chunk_words = words[i:i + chunk_size]
        chunk = " ".join(chunk_words)
        if len(chunk.strip()) > 50:  # Skip tiny chunks
            chunks.append(chunk)
        i += chunk_size - overlap
    return chunks


def create_embeddings(texts: List[str]) -> np.ndarray:
    """Create embeddings for a list of texts"""
    model = get_embedding_model()
    embeddings = model.encode(texts, show_progress_bar=False, batch_size=32)
    return embeddings.astype(np.float32)


async def build_lecture_index(lecture_id: str, text: str) -> bool:
    """Build FAISS index for a lecture"""
    try:
        chunks = chunk_text(text)
        if not chunks:
            logger.warning(f"No chunks for lecture {lecture_id}")
            return False

        embeddings = create_embeddings(chunks)
        dimension = embeddings.shape[1]

        # Create FAISS index
        index = faiss.IndexFlatL2(dimension)
        index.add(embeddings)

        # Save index and chunks
        store_dir = os.path.join(VECTOR_STORE_PATH, lecture_id)
        os.makedirs(store_dir, exist_ok=True)

        faiss.write_index(index, os.path.join(store_dir, "index.faiss"))
        with open(os.path.join(store_dir, "chunks.pkl"), "wb") as f:
            pickle.dump(chunks, f)

        logger.info(f"✅ Vector index built for lecture {lecture_id}: {len(chunks)} chunks")
        return True
    except Exception as e:
        logger.error(f"Error building index for {lecture_id}: {e}")
        return False


async def search_lecture(lecture_id: str, query: str, top_k: int = 5) -> List[Tuple[str, float]]:
    """Search within a specific lecture's index"""
    store_dir = os.path.join(VECTOR_STORE_PATH, lecture_id)
    index_path = os.path.join(store_dir, "index.faiss")
    chunks_path = os.path.join(store_dir, "chunks.pkl")

    if not os.path.exists(index_path):
        return []

    try:
        index = faiss.read_index(index_path)
        with open(chunks_path, "rb") as f:
            chunks = pickle.load(f)

        query_embedding = create_embeddings([query])
        distances, indices = index.search(query_embedding, min(top_k, len(chunks)))

        results = []
        for dist, idx in zip(distances[0], indices[0]):
            if idx < len(chunks) and idx >= 0:
                # Convert L2 distance to similarity score (0-1)
                score = 1 / (1 + float(dist))
                results.append((chunks[idx], score))

        return results
    except Exception as e:
        logger.error(f"Search error for lecture {lecture_id}: {e}")
        return []


async def search_all_lectures(user_lecture_ids: List[str], query: str, top_k: int = 3) -> List[Dict[str, Any]]:
    """Search across all lectures for a user"""
    all_results = []
    for lecture_id in user_lecture_ids:
        results = await search_lecture(lecture_id, query, top_k=2)
        for chunk, score in results:
            all_results.append({
                "lecture_id": lecture_id,
                "chunk": chunk,
                "score": score
            })

    # Sort by score descending
    all_results.sort(key=lambda x: x["score"], reverse=True)
    return all_results[:top_k]


async def get_context_for_chat(lecture_id: str, query: str, top_k: int = 5) -> str:
    """Get relevant context chunks for RAG chatbot"""
    results = await search_lecture(lecture_id, query, top_k)
    if not results:
        return ""
    context_parts = [chunk for chunk, score in results if score > 0.1]
    return "\n\n---\n\n".join(context_parts)


def delete_lecture_index(lecture_id: str):
    """Delete vector store for a lecture"""
    import shutil
    store_dir = os.path.join(VECTOR_STORE_PATH, lecture_id)
    if os.path.exists(store_dir):
        shutil.rmtree(store_dir)
        logger.info(f"Deleted vector store for lecture {lecture_id}")
