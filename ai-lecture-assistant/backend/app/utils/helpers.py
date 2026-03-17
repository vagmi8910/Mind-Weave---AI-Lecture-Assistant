import re
import os
from datetime import datetime
from typing import Any, Dict


def sanitize_filename(filename: str) -> str:
    """Remove unsafe characters from filename"""
    name, ext = os.path.splitext(filename)
    name = re.sub(r'[^\w\s-]', '', name).strip()
    name = re.sub(r'[-\s]+', '-', name)
    return f"{name}{ext}"


def serialize_doc(doc: Dict[str, Any]) -> Dict[str, Any]:
    """Convert MongoDB document to JSON-serializable dict"""
    if doc is None:
        return {}
    result = {}
    for key, value in doc.items():
        if key == '_id':
            result['id'] = str(value)
        elif isinstance(value, datetime):
            result[key] = value.isoformat()
        else:
            result[key] = value
    return result


def truncate_text(text: str, max_chars: int = 8000) -> str:
    """Truncate text for LLM context window"""
    if len(text) <= max_chars:
        return text
    # Try to cut at sentence boundary
    truncated = text[:max_chars]
    last_period = truncated.rfind('.')
    if last_period > max_chars * 0.8:
        return truncated[:last_period + 1]
    return truncated


def estimate_reading_time(text: str) -> float:
    """Estimate reading time in minutes (200 wpm)"""
    words = len(text.split())
    return round(words / 200, 1)


def format_file_size(bytes_: int) -> str:
    """Human-readable file size"""
    for unit in ['B', 'KB', 'MB', 'GB']:
        if bytes_ < 1024:
            return f"{bytes_:.1f} {unit}"
        bytes_ /= 1024
    return f"{bytes_:.1f} TB"
