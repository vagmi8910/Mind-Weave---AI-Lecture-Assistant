'use client'
import { useEffect, useRef, useState, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import { chatAPI, lectureAPI, voiceAPI } from '@/lib/api'
import toast from 'react-hot-toast'
import {
  Send, Mic, MicOff, Bot, User, Loader2,
  ChevronDown, Trash2, Sparkles, BookOpen, Square
} from 'lucide-react'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

export default function ChatPage() {
  const searchParams = useSearchParams()
  const defaultLecture = searchParams.get('lecture') || ''
  const [lectures, setLectures] = useState<any[]>([])
  const [selectedLecture, setSelectedLecture] = useState(defaultLecture)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [language, setLanguage] = useState('english')
  const [simplifyMode, setSimplifyMode] = useState(false)

  // ── Voice recording state ─────────────────────────────────────────────────
  const [recording, setRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const streamRef = useRef<MediaStream | null>(null)

  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    lectureAPI.list({ status: 'completed', limit: 50 }).then((r) => {
      setLectures(r.data.lectures || [])
      if (!selectedLecture && r.data.lectures?.length > 0) {
        setSelectedLecture(r.data.lectures[0].id)
      }
    })
  }, [])

  useEffect(() => {
    if (selectedLecture) {
      chatAPI.getHistory(selectedLecture).then((r) => {
        const msgs: Message[] = []
        for (const h of r.data.history || []) {
          msgs.push({ id: h.id + '_u', role: 'user', content: h.message, timestamp: new Date(h.created_at) })
          msgs.push({ id: h.id + '_a', role: 'assistant', content: h.answer, timestamp: new Date(h.created_at) })
        }
        setMessages(msgs)
      }).catch(() => setMessages([]))
    }
  }, [selectedLecture])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // ── Send message ──────────────────────────────────────────────────────────
  const sendMessage = async (text?: string) => {
    const msg = (text || input).trim()
    if (!msg || !selectedLecture) return
    setInput('')

    const userMsg: Message = {
      id: Date.now() + '_u',
      role: 'user',
      content: msg,
      timestamp: new Date(),
    }
    setMessages((prev) => [...prev, userMsg])
    setLoading(true)

    try {
      let answer = ''
      if (simplifyMode) {
        const res = await chatAPI.simplify({ text: msg, lecture_id: selectedLecture })
        answer = `**Simplified:**\n${res.data.simplified}`
        if (res.data.analogy) answer += `\n\n**Analogy:** ${res.data.analogy}`
      } else {
        const res = await chatAPI.send({ lecture_id: selectedLecture, message: msg, language })
        answer = res.data.answer
      }
      setMessages((prev) => [...prev, {
        id: Date.now() + '_a', role: 'assistant', content: answer, timestamp: new Date()
      }])
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to get answer')
      setMessages((prev) => prev.filter((m) => m.id !== userMsg.id))
    } finally {
      setLoading(false)
    }
  }

  // ── Start recording ───────────────────────────────────────────────────────
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      chunksRef.current = []

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/ogg')
          ? 'audio/ogg'
          : 'audio/mp4'

      const mr = new MediaRecorder(stream, { mimeType })
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }
      mr.start(250) // collect chunks every 250ms
      mediaRecorderRef.current = mr
      setRecording(true)
      toast.success('Recording started — speak now', { icon: '🎤' })
    } catch (err: any) {
      if (err.name === 'NotAllowedError') {
        toast.error('Microphone access denied — please allow mic in browser settings')
      } else {
        toast.error('Could not access microphone')
      }
    }
  }

  // ── Stop recording & transcribe ───────────────────────────────────────────
  const stopRecording = async () => {
    if (!mediaRecorderRef.current) return
    setRecording(false)
    setTranscribing(true)

    const mr = mediaRecorderRef.current
    mr.stop()

    // Stop all mic tracks
    streamRef.current?.getTracks().forEach((t) => t.stop())

    // Wait for final chunks
    await new Promise<void>((resolve) => {
      mr.onstop = () => resolve()
    })

    const audioBlob = new Blob(chunksRef.current, { type: mr.mimeType })

    if (audioBlob.size < 1000) {
      toast.error('Recording too short — please speak for at least 1 second')
      setTranscribing(false)
      return
    }

    try {
      toast.loading('Transcribing your voice…', { id: 'transcribe' })
      const res = await voiceAPI.transcribe(audioBlob)
      const text = res.data.text
      toast.success('Voice transcribed!', { id: 'transcribe' })
      setInput(text)
      // Auto-send after transcription
      setTimeout(() => sendMessage(text), 300)
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Transcription failed', { id: 'transcribe' })
    } finally {
      setTranscribing(false)
    }
  }

  const handleMicClick = () => {
    if (recording) {
      stopRecording()
    } else {
      startRecording()
    }
  }

  const clearHistory = async () => {
    if (!selectedLecture) return
    await chatAPI.clearHistory(selectedLecture)
    setMessages([])
    toast.success('Chat cleared')
  }

  const lectureName = lectures.find((l) => l.id === selectedLecture)?.title || 'Select a lecture'

  return (
    <AppShell>
      <div className="flex flex-col h-full page-enter">

        {/* Header */}
        <div className="px-6 py-4 border-b border-[rgba(147,149,184,0.1)] flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[rgba(0,245,212,0.1)] flex items-center justify-center">
              <Bot size={16} className="text-[#00f5d4]" />
            </div>
            <div>
              <h1 className="font-display text-base font-700 text-white">AI Tutor</h1>
              <p className="text-xs text-[#9395b8] truncate max-w-[200px]">{lectureName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Lecture selector */}
            <div className="relative">
              <select value={selectedLecture} onChange={(e) => setSelectedLecture(e.target.value)}
                className="input text-xs py-2 pr-8 appearance-none cursor-pointer max-w-[200px]">
                <option value="">— Select Lecture —</option>
                {lectures.map((l) => (
                  <option key={l.id} value={l.id}>{l.title}</option>
                ))}
              </select>
              <ChevronDown size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6a6d99] pointer-events-none" />
            </div>

            {/* Language */}
            <select value={language} onChange={(e) => setLanguage(e.target.value)}
              className="input text-xs py-2 w-[110px]">
              <option value="english">English</option>
              <option value="hindi">Hindi</option>
              <option value="kannada">Kannada</option>
              <option value="tamil">Tamil</option>
            </select>

            {/* Simplify toggle */}
            <button onClick={() => setSimplifyMode(!simplifyMode)}
              className={`p-2.5 rounded-xl border transition-all flex items-center gap-1.5 text-xs font-500 ${simplifyMode
                  ? 'bg-[rgba(255,183,3,0.1)] border-[rgba(255,183,3,0.3)] text-[#ffb703]'
                  : 'border-[rgba(147,149,184,0.15)] text-[#9395b8] hover:text-white'
                }`} title="Simplify mode">
              <Sparkles size={14} />
            </button>

            {/* Clear */}
            <button onClick={clearHistory}
              className="p-2.5 rounded-xl border border-[rgba(147,149,184,0.15)] text-[#9395b8] hover:text-[#ff6b6b] hover:border-[rgba(255,107,107,0.2)] transition-all">
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
          {messages.length === 0 && (
            <div className="text-center py-16">
              <div className="w-16 h-16 rounded-2xl bg-[rgba(0,245,212,0.08)] flex items-center justify-center mx-auto mb-4">
                <BookOpen size={28} className="text-[#00f5d4]" />
              </div>
              <h3 className="font-display text-base font-600 text-white mb-2">
                Ask anything about your lecture
              </h3>
              <p className="text-sm text-[#9395b8] max-w-sm mx-auto mb-5">
                {selectedLecture
                  ? 'I\'ve read your lecture and I\'m ready to help. Type or use the 🎤 mic button.'
                  : 'Select a lecture from the dropdown above to get started.'}
              </p>
              {selectedLecture && (
                <div className="flex flex-wrap gap-2 justify-center">
                  {['Explain the main concept', 'What are the key points?', 'Quiz me on this'].map((q) => (
                    <button key={q} onClick={() => sendMessage(q)}
                      className="text-xs px-3 py-2 rounded-lg bg-[rgba(0,245,212,0.08)] text-[#00f5d4] border border-[rgba(0,245,212,0.2)] hover:bg-[rgba(0,245,212,0.15)] transition-all">
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.role === 'assistant' && (
                <div className="w-7 h-7 rounded-lg bg-[rgba(0,245,212,0.1)] flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Bot size={14} className="text-[#00f5d4]" />
                </div>
              )}
              <div className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${m.role === 'user'
                  ? 'bg-[rgba(0,245,212,0.1)] text-white border border-[rgba(0,245,212,0.15)] rounded-tr-sm'
                  : 'glass text-[#e0e0ea] rounded-tl-sm'
                }`}>
                <p className="whitespace-pre-wrap">{m.content}</p>
              </div>
              {m.role === 'user' && (
                <div className="w-7 h-7 rounded-lg bg-[rgba(155,93,229,0.1)] flex items-center justify-center flex-shrink-0 mt-0.5">
                  <User size={14} className="text-[#9b5de5]" />
                </div>
              )}
            </div>
          ))}

          {/* Typing indicator */}
          {loading && (
            <div className="flex gap-3">
              <div className="w-7 h-7 rounded-lg bg-[rgba(0,245,212,0.1)] flex items-center justify-center flex-shrink-0">
                <Bot size={14} className="text-[#00f5d4]" />
              </div>
              <div className="glass rounded-2xl rounded-tl-sm px-4 py-3">
                <div className="flex gap-1.5 items-center h-4">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="w-1.5 h-1.5 rounded-full bg-[#00f5d4] animate-bounce"
                      style={{ animationDelay: `${i * 0.15}s` }} />
                  ))}
                </div>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input bar */}
        <div className="px-6 py-4 border-t border-[rgba(147,149,184,0.1)]">
          {simplifyMode && (
            <div className="flex items-center gap-2 mb-2 text-xs text-[#ffb703]">
              <Sparkles size={12} />
              Simplify mode — type any concept to get a plain explanation
            </div>
          )}

          {/* Recording indicator */}
          {recording && (
            <div className="flex items-center gap-2 mb-2 text-xs text-[#ff6b6b] animate-pulse">
              <div className="w-2 h-2 rounded-full bg-[#ff6b6b]" />
              Recording… click the mic button again to stop and transcribe
            </div>
          )}
          {transcribing && (
            <div className="flex items-center gap-2 mb-2 text-xs text-[#9b5de5]">
              <Loader2 size={12} className="animate-spin" />
              Transcribing with Whisper AI…
            </div>
          )}

          <div className="flex gap-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
              placeholder={
                recording ? 'Recording in progress…' :
                  transcribing ? 'Transcribing…' :
                    selectedLecture ? 'Ask a question or press 🎤 to speak…' :
                      'Select a lecture first'
              }
              disabled={!selectedLecture || loading || recording || transcribing}
              className="input flex-1 disabled:opacity-50"
            />

            {/* Mic button */}
            <button
              onClick={handleMicClick}
              disabled={!selectedLecture || transcribing}
              title={recording ? 'Stop recording' : 'Start voice input'}
              className={`p-3 rounded-xl border transition-all disabled:opacity-50 ${recording
                  ? 'bg-[rgba(255,107,107,0.15)] border-[rgba(255,107,107,0.4)] text-[#ff6b6b] animate-pulse'
                  : transcribing
                    ? 'bg-[rgba(155,93,229,0.1)] border-[rgba(155,93,229,0.3)] text-[#9b5de5]'
                    : 'border-[rgba(147,149,184,0.15)] text-[#9395b8] hover:text-[#00f5d4] hover:border-[rgba(0,245,212,0.3)]'
                }`}>
              {recording
                ? <Square size={16} />
                : transcribing
                  ? <Loader2 size={16} className="animate-spin" />
                  : <Mic size={16} />}
            </button>

            {/* Send button */}
            <button
              onClick={() => sendMessage()}
              disabled={!input.trim() || !selectedLecture || loading}
              className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed px-4">
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  )
}