# 🎓 Mind Weave - Turn any lecture into knowledge

An AI-powered learning platform that transforms any lecture — video, audio, PDF, or YouTube link — into structured knowledge. Upload once, and get transcripts, summaries, quizzes, a chatbot that knows your content, and visual knowledge graphs.

---

## What it does

Students spend hours watching lectures and re-reading notes. AI Lecture Assistant automates the tedious parts so you can focus on actually learning.

Upload any lecture and within minutes you get:

- **Transcript** — every word from the audio, timestamped
- **Summary** — short overview + detailed breakdown + key points
- **Structured Notes** — definitions, examples, important points
- **Quiz** — 10 auto-generated MCQs to test your understanding
- **AI Tutor** — ask any question about the lecture, get instant answers
- **Knowledge Graph** — visual map of how concepts connect
- **Study Planner** — personalised weekly schedule based on your uploads

Everything works in **English, Hindi, Kannada, and Tamil**.

---

## How it works

```
Your lecture
     ↓
faster-Whisper  →  transcript (video/audio)
pdfplumber      →  extracted text (PDF/DOCX/PPTX)
     ↓
Groq LLM  →  summary, notes, quiz, knowledge graph
     ↓
FAISS vector DB  →  powers the RAG chatbot
```

The backend processes everything asynchronously in the background. You upload, get redirected to your dashboard, and watch the lecture card update from "Processing" to "Ready" in real time.

---

## Tech Stack

| | |
|---|---|
| **Frontend** | Next.js 14, TailwindCSS, Recharts |
| **Backend** | FastAPI (Python) |
| **Database** | MongoDB |
| **AI / LLM** | Groq API (Llama 3) |
| **Speech-to-Text** | faster-whisper (runs locally) |
| **Vector Search** | FAISS + sentence-transformers |
| **Auth** | JWT |

---

## Features

| Feature | Description |
|---|---|
| Multi-format upload | MP4, MP3, PDF, DOCX, PPTX, YouTube URLs |
| Whisper transcription | Local speech-to-text with real timestamps |
| AI summarization | Short, detailed, key points — in your language |
| Topic segmentation | Auto-detects lecture sections |
| Quiz generator | 10 MCQs with explanations, auto-graded |
| RAG Chatbot | Ask questions, get answers grounded in your lecture |
| Voice input | Speak your question into the mic |
| Knowledge graph | Mind map of concepts and relationships |
| Smart search | Semantic search across all your lectures |
| Multi-language | EN / HI / KN / TA |
| Analytics | Study hours, quiz scores, weekly progress |
| Study planner | AI-generated schedule from your uploads |

---

## Setup

See [`SETUP.md`](SETUP.md) for installation instructions.

Quick version:
```bash
# Backend
cd backend && pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Frontend
cd frontend && npm install && npm run dev
```

Needs: Python 3.10+, Node 18+, MongoDB, Groq API key.

---

## Project Structure

```
backend/
  app/
    routers/     # auth, upload, lectures, quiz, chat, analytics, search, voice, planner
    services/    # groq, whisper, document, vector, youtube, processing
    core/        # config, database, security

frontend/
  src/
    app/         # dashboard, upload, lecture, chat, analytics, knowledge-graph, planner
    components/  # AppShell, LectureCard
    lib/         # api client
    store/       # auth state
```

---

