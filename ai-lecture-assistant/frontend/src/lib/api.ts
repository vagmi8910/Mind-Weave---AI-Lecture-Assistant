import axios from 'axios'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'

export const api = axios.create({
  baseURL: API_URL,
  timeout: 300000,
})

// Auto-follow redirects & inject JWT token
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  }
  // Ensure trailing slash to avoid 307 redirects from FastAPI
  if (config.url && !config.url.includes('?') && !config.url.endsWith('/')) {
    config.url = config.url + '/'
  }
  return config
})

// Handle 401 globally
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authAPI = {
  signup: (data: { name: string; email: string; password: string }) =>
    api.post('/auth/signup/', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login/', data),
  me: () => api.get('/auth/me/'),
}

// ── Upload ────────────────────────────────────────────────────────────────────
export const uploadAPI = {
  uploadFile: (formData: FormData, onProgress?: (p: number) => void) =>
    api.post('/upload/file/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (onProgress && e.total) {
          onProgress(Math.round((e.loaded / e.total) * 100))
        }
      },
    }),
  uploadYoutube: (data: { youtube_url: string; title?: string; language?: string }) =>
    api.post('/upload/youtube/', data),
  deleteLecture: (id: string) => api.delete(`/upload/${id}/`),
}

// ── Lectures ──────────────────────────────────────────────────────────────────
export const lectureAPI = {
  list: (params?: { skip?: number; limit?: number; status?: string }) =>
    api.get('/lectures/', { params }),
  get: (id: string) => api.get(`/lectures/${id}/`),
  getStatus: (id: string) => api.get(`/lectures/${id}/status/`),
  regenerateSummary: (id: string, data: { lecture_id: string; language: string }) =>
    api.post(`/lectures/${id}/regenerate-summary/`, data),
  regenerateNotes: (id: string) => api.post(`/lectures/${id}/regenerate-notes/`),
  regenerateKnowledgeGraph: (id: string) =>
    api.post(`/lectures/${id}/regenerate-knowledge-graph/`),
}

// ── Quiz ──────────────────────────────────────────────────────────────────────
export const quizAPI = {
  get: (lectureId: string) => api.get(`/quiz/${lectureId}/`),
  regenerate: (lectureId: string, numQuestions?: number) =>
    api.post(`/quiz/${lectureId}/regenerate/`, null, {
      params: { num_questions: numQuestions || 10 },
    }),
  submit: (data: { quiz_id: string; answers: number[] }) =>
    api.post('/quiz/submit/', data),
  getResults: (lectureId: string) => api.get(`/quiz/results/${lectureId}/`),
}

// ── Chat ──────────────────────────────────────────────────────────────────────
export const chatAPI = {
  send: (data: { lecture_id: string; message: string; language?: string }) =>
    api.post('/chat/', data),
  getHistory: (lectureId: string) => api.get(`/chat/history/${lectureId}/`),
  clearHistory: (lectureId: string) => api.delete(`/chat/history/${lectureId}/`),
  simplify: (data: { text: string; lecture_id?: string }) =>
    api.post('/chat/simplify/', data),
}

// ── Analytics ─────────────────────────────────────────────────────────────────
export const analyticsAPI = {
  get: () => api.get('/analytics/'),
  getHistory: (params?: { skip?: number; limit?: number }) =>
    api.get('/analytics/history/', { params }),
}

// ── Search ────────────────────────────────────────────────────────────────────
export const searchAPI = {
  search: (query: string, limit?: number) =>
    api.get('/search/', { params: { q: query, limit: limit || 5 } }),
}

// ── Planner ───────────────────────────────────────────────────────────────────
export const plannerAPI = {
  generate: (data: { lecture_ids: string[]; days?: number; hours_per_day?: number }) =>
    api.post('/planner/generate/', data),
}

export default api

// ── Voice ─────────────────────────────────────────────────────────────────────
export const voiceAPI = {
  transcribe: (audioBlob: Blob) => {
    const formData = new FormData()
    formData.append('audio', audioBlob, 'voice.webm')
    return api.post('/voice/transcribe/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    })
  },
}

// ── Podcast ───────────────────────────────────────────────────────────────────
export const podcastAPI = {
  get: (lectureId: string) => api.get(`/podcast/${lectureId}/`),
  generate: (lectureId: string) => api.post(`/podcast/${lectureId}/generate/`),
  delete: (lectureId: string) => api.delete(`/podcast/${lectureId}/`),
  audioUrl: (lectureId: string) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') || '' : ''
    return `${API_URL}/podcast/${lectureId}/audio/?token=${token}`
  },
}