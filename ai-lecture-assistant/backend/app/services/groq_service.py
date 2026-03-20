from groq import AsyncGroq
from app.core.config import settings
from typing import List, Dict, Any, Optional
import json
import logging
import re

logger = logging.getLogger(__name__)

client = AsyncGroq(api_key=settings.groq_api_key)

GROQ_MODEL       = "llama-3.1-8b-instant"
GROQ_MODEL_LARGE = "llama-3.3-70b-versatile"

LANGUAGE_PROMPTS = {
    "english": "Respond in English.",
    "hindi":   "Respond in Hindi (हिंदी में जवाब दें).",
    "kannada": "Respond in Kannada (ಕನ್ನಡದಲ್ಲಿ ಉತ್ತರಿಸಿ).",
    "tamil":   "Respond in Tamil (தமிழில் பதிலளிக்கவும்).",
}


async def call_groq(prompt: str, system: str = "", model: str = GROQ_MODEL, max_tokens: int = 2048) -> str:
    try:
        messages = []
        if system:
            messages.append({"role": "system", "content": system})
        messages.append({"role": "user", "content": prompt})
        response = await client.chat.completions.create(
            model=model, messages=messages,
            max_tokens=max_tokens, temperature=0.3,
        )
        return response.choices[0].message.content.strip()
    except Exception as e:
        logger.error(f"Groq API error: {e}")
        raise


def parse_json_response(text: str) -> Any:
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    match = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    if match:
        try:
            return json.loads(match.group(1))
        except json.JSONDecodeError:
            pass
    for start_char, end_char in [('{', '}'), ('[', ']')]:
        start = text.find(start_char)
        end   = text.rfind(end_char)
        if start != -1 and end != -1:
            try:
                return json.loads(text[start:end + 1])
            except json.JSONDecodeError:
                pass
    return None


async def generate_short_summary(text: str, language: str = "english") -> str:
    lang = LANGUAGE_PROMPTS.get(language, LANGUAGE_PROMPTS["english"])
    system = f"You are an expert educational content summarizer. {lang}"
    prompt = f"""Create a concise summary (3-5 sentences) of this lecture content.
Capture the main idea and key takeaways.

Content:
{text[:6000]}

Provide only the summary, no preamble."""
    return await call_groq(prompt, system)


async def generate_detailed_summary(text: str, language: str = "english") -> str:
    lang = LANGUAGE_PROMPTS.get(language, LANGUAGE_PROMPTS["english"])
    system = f"You are an expert educational content summarizer. {lang}"
    prompt = f"""Create a comprehensive, detailed summary of this lecture content.
Include: main concepts, explanations, examples mentioned, and conclusions.
Format with clear paragraphs. Aim for 300-500 words.

Content:
{text[:8000]}

Provide only the detailed summary."""
    return await call_groq(prompt, system, model=GROQ_MODEL_LARGE, max_tokens=3000)


async def generate_key_points(text: str, language: str = "english") -> List[str]:
    lang = LANGUAGE_PROMPTS.get(language, LANGUAGE_PROMPTS["english"])
    system = f"You are an educational content analyst. {lang}"
    prompt = f"""Extract the 8-12 most important key points from this lecture.
Return ONLY a JSON array of strings. No other text.

Example: ["Point 1", "Point 2", "Point 3"]

Content:
{text[:6000]}"""
    result = await call_groq(prompt, system)
    parsed = parse_json_response(result)
    if isinstance(parsed, list):
        return [str(p) for p in parsed]
    lines = [l.strip().lstrip("•-*123456789.").strip() for l in result.split("\n") if l.strip()]
    return [l for l in lines if len(l) > 10][:12]


async def generate_topics(text: str, language: str = "english") -> List[Dict[str, Any]]:
    lang = LANGUAGE_PROMPTS.get(language, LANGUAGE_PROMPTS["english"])
    system = f"You are an expert at segmenting educational content. {lang}"
    prompt = f"""Identify the main topics/sections in this lecture content.
Return ONLY a JSON array with this exact format:
[
  {{"topic_number": 1, "title": "Introduction", "description": "Brief description", "start_percentage": 0}},
  {{"topic_number": 2, "title": "Main Concept", "description": "Brief description", "start_percentage": 20}}
]

Content:
{text[:6000]}"""
    result = await call_groq(prompt, system)
    parsed = parse_json_response(result)
    if isinstance(parsed, list):
        return parsed
    return [{"topic_number": 1, "title": "Main Content", "description": "Lecture content", "start_percentage": 0}]


async def generate_timestamps(text: str, duration_seconds: float, language: str = "english") -> List[Dict[str, Any]]:
    lang = LANGUAGE_PROMPTS.get(language, LANGUAGE_PROMPTS["english"])
    system = f"You are an expert at creating video timestamps. {lang}"
    prompt = f"""Based on this transcript and total duration of {duration_seconds:.0f} seconds ({duration_seconds/60:.1f} minutes),
generate timestamps for major topic changes.
Return ONLY a JSON array:
[
  {{"time": "00:00", "seconds": 0, "topic": "Introduction"}},
  {{"time": "02:30", "seconds": 150, "topic": "Main Concept"}}
]

Transcript:
{text[:6000]}"""
    result = await call_groq(prompt, system)
    parsed = parse_json_response(result)
    if isinstance(parsed, list):
        return parsed
    return [{"time": "00:00", "seconds": 0, "topic": "Full Lecture"}]


async def generate_notes(text: str, language: str = "english") -> Dict[str, Any]:
    lang = LANGUAGE_PROMPTS.get(language, LANGUAGE_PROMPTS["english"])
    system = f"You are an expert note-taker for students. {lang}"
    prompt = f"""Convert this lecture into structured study notes.
Return ONLY a JSON object with this structure:
{{
  "title": "Lecture Title",
  "overview": "One paragraph overview",
  "definitions": [{{"term": "term", "definition": "definition"}}],
  "explanations": [{{"concept": "concept", "explanation": "detailed explanation"}}],
  "examples": ["example 1", "example 2"],
  "important_points": ["point 1", "point 2"],
  "formulas_or_rules": ["formula/rule 1"],
  "conclusion": "Summary conclusion"
}}

Content:
{text[:6000]}"""
    result = await call_groq(prompt, system, model=GROQ_MODEL_LARGE, max_tokens=3000)
    parsed = parse_json_response(result)
    if isinstance(parsed, dict):
        return parsed
    return {"title": "Lecture Notes", "overview": text[:500], "important_points": [], "examples": []}


async def generate_quiz(text: str, num_questions: int = 10, language: str = "english") -> List[Dict[str, Any]]:
    lang = LANGUAGE_PROMPTS.get(language, LANGUAGE_PROMPTS["english"])
    system = f"""You are an expert quiz generator for educational content.
Create challenging but fair multiple-choice questions. {lang}
Write ALL questions, options and explanations in the requested language."""
    prompt = f"""Generate exactly {num_questions} multiple-choice questions from this lecture content.
Return ONLY a JSON array with this exact format:
[
  {{
    "question": "What is...?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correct_answer": 0,
    "explanation": "The answer is A because..."
  }}
]
correct_answer is the 0-based index of the correct option.
Write everything in the language specified in the system prompt.

Content:
{text[:6000]}"""
    result = await call_groq(prompt, system, model=GROQ_MODEL_LARGE, max_tokens=4000)
    parsed = parse_json_response(result)
    if isinstance(parsed, list):
        return parsed
    return []


async def extract_knowledge_graph(text: str) -> List[Dict[str, Any]]:
    system = "You are an expert at extracting knowledge graphs from educational content."
    prompt = f"""Extract concept relationships from this lecture content.
Return ONLY a JSON array of relationships:
[
  {{"source": "Neural Network", "relation": "uses", "target": "Backpropagation"}},
  {{"source": "Gradient Descent", "relation": "optimizes", "target": "Loss Function"}}
]
Extract 15-25 meaningful relationships.

Content:
{text[:5000]}"""
    result = await call_groq(prompt, system)
    parsed = parse_json_response(result)
    if isinstance(parsed, list):
        return parsed
    return []


async def chat_with_context(question: str, context: str, history: List[Dict] = None, language: str = "english") -> str:
    lang = LANGUAGE_PROMPTS.get(language, LANGUAGE_PROMPTS["english"])
    system = f"""You are a helpful AI tutor. Answer questions based ONLY on the provided lecture content.
If the answer is not in the content, say so clearly. {lang}
Be concise, accurate, and educational."""

    history_text = ""
    if history:
        for h in history[-4:]:
            history_text += f"Student: {h['message']}\nTutor: {h['answer']}\n\n"

    prompt = f"""Lecture Content:
{context[:4000]}

{f'Previous conversation:{chr(10)}{history_text}' if history_text else ''}

Student Question: {question}

Answer based on the lecture content:"""
    return await call_groq(prompt, system, model=GROQ_MODEL_LARGE)


async def simplify_concept(text: str, context: str = "") -> Dict[str, Any]:
    system = "You are an expert at explaining complex concepts simply. Use analogies and simple language."
    prompt = f"""Explain this text/concept in very simple terms that a high school student can understand.
{f'Context from lecture: {context[:1000]}' if context else ''}

Text to simplify: "{text}"

Return ONLY a JSON object:
{{
  "simplified": "Simple explanation",
  "analogy": "A helpful analogy",
  "examples": ["Everyday example 1", "Everyday example 2"]
}}"""
    result = await call_groq(prompt, system)
    parsed = parse_json_response(result)
    if isinstance(parsed, dict):
        return parsed
    return {"simplified": result, "analogy": "", "examples": []}


async def generate_study_plan(lectures_info: List[Dict], days: int, hours_per_day: float) -> Dict[str, Any]:
    system = "You are an expert academic study planner."
    lectures_text = "\n".join([f"- {l['title']} ({l.get('duration', 'unknown duration')})" for l in lectures_info])
    prompt = f"""Create a {days}-day study plan for these lectures:
{lectures_text}

Student has {hours_per_day} hours per day available.

Return ONLY a JSON object:
{{
  "plan": [
    {{
      "day": 1,
      "date_label": "Day 1",
      "tasks": [
        {{"lecture": "Lecture title", "activity": "Watch and take notes", "duration_minutes": 60}}
      ],
      "total_hours": 2.0,
      "focus_topic": "Introduction to basics"
    }}
  ],
  "recommendations": ["Study tip 1", "Study tip 2"]
}}"""
    result = await call_groq(prompt, system, model=GROQ_MODEL_LARGE, max_tokens=3000)
    parsed = parse_json_response(result)
    if isinstance(parsed, dict):
        return parsed
    return {"plan": [], "recommendations": []}


async def smart_search(query: str, lectures_data: List[Dict]) -> List[Dict[str, Any]]:
    system = "You are an expert at finding relevant content in educational materials."
    content_summary = "\n\n".join([
        f"Lecture ID: {l['id']}\nTitle: {l['title']}\nContent preview: {l.get('transcript', l.get('text', ''))[:500]}"
        for l in lectures_data[:10]
    ])
    prompt = f"""Query: "{query}"

Available lectures:
{content_summary}

Find which lectures contain information relevant to the query.
Return ONLY a JSON array:
[
  {{
    "lecture_id": "id",
    "relevance": "high/medium/low",
    "snippet": "Relevant excerpt or description",
    "section": "Which section/topic discusses this"
  }}
]"""
    result = await call_groq(prompt, system)
    parsed = parse_json_response(result)
    if isinstance(parsed, list):
        return parsed
    return []

async def generate_podcast_script(text: str, language: str = "english") -> str:
    """Generate a 2-person podcast dialogue from lecture content"""
    lang = LANGUAGE_PROMPTS.get(language, LANGUAGE_PROMPTS["english"])

    system = f"""You are a podcast script writer for educational content.
Write natural, engaging conversations between two hosts — Host1 (teacher) and Host2 (curious student).
{lang}
Write the ENTIRE script in the requested language."""

    prompt = f"""Create a short engaging podcast script (8-12 exchanges) based on this lecture content.
Format EXACTLY like this — no extra text, just the script:

Host1: [opening line about the topic]
Host2: [curious question or reaction]
Host1: [explanation]
Host2: [follow-up or insight]

Rules:
- Keep each line conversational and natural
- Host1 explains, Host2 asks questions and reacts
- Cover the main concepts from the lecture
- End with a summary and closing
- Write everything in the language specified
- Each line should be 1-3 sentences max

Lecture content:
{text[:5000]}"""

    return await call_groq(prompt, system, model=GROQ_MODEL_LARGE, max_tokens=2000)