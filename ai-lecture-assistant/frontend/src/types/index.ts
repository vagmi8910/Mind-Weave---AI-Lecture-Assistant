export type ProcessingStatus = 'pending' | 'processing' | 'completed' | 'failed'

export type FileType = 'video' | 'audio' | 'pdf' | 'docx' | 'pptx' | 'youtube'

export type Language = 'english' | 'hindi' | 'kannada' | 'tamil'

export interface User {
  id: string
  name: string
  email: string
  created_at?: string
  total_study_hours?: number
  quizzes_completed?: number
}

export interface Topic {
  topic_number: number
  title: string
  description?: string
  start_percentage?: number
}

export interface Timestamp {
  time: string
  seconds: number
  topic: string
}

export interface KnowledgeGraphEdge {
  source: string
  relation: string
  target: string
}

export interface QuizQuestion {
  question: string
  options: string[]
  correct_answer: number
  explanation?: string
}

export interface Lecture {
  id: string
  user_id: string
  title: string
  file_type: FileType
  file_name?: string
  file_path?: string
  youtube_url?: string
  youtube_thumbnail?: string
  status: ProcessingStatus
  language: Language
  transcript?: string
  short_summary?: string
  detailed_summary?: string
  key_points?: string[]
  topics?: Topic[]
  timestamps?: Timestamp[]
  notes?: Record<string, any>
  knowledge_graph?: KnowledgeGraphEdge[]
  duration_seconds?: number
  file_size_bytes?: number
  created_at: string
  updated_at?: string
  error_message?: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

export interface QuizResult {
  quiz_id: string
  score: number
  total: number
  percentage: number
  feedback: Array<{
    question_index: number
    question: string
    user_answer: number
    correct_answer: number
    is_correct: boolean
    explanation: string
  }>
}

export interface Analytics {
  total_lectures: number
  total_hours: number
  quizzes_taken: number
  avg_quiz_score: number
  weekly_progress: Array<{ week: string; lectures: number; label: string }>
  file_type_breakdown: Record<string, number>
  recent_activity: Lecture[]
  daily_activity: Array<{ date: string; label: string; count: number }>
  quiz_history: Array<{ percentage: number; date: string; score: number; total: number }>
}

export interface SearchResult {
  lecture_id: string
  lecture_title: string
  file_type: FileType
  snippet: string
  relevance_score: number
  section?: string
}

export interface StudyPlanDay {
  day: number
  date_label: string
  tasks: Array<{
    lecture: string
    activity: string
    duration_minutes?: number
  }>
  total_hours: number
  focus_topic?: string
}
