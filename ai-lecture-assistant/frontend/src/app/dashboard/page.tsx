'use client'
import { useEffect, useState, useCallback } from 'react'
import AppShell from '@/components/layout/AppShell'
import { lectureAPI, analyticsAPI, uploadAPI } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'
import toast from 'react-hot-toast'
import {
  Upload, BookOpen, Clock, TrendingUp, Plus,
  BarChart3, Brain, Zap, RefreshCw, FileVideo,
  FileAudio, FileText, Youtube, Presentation,
  CheckCircle2, AlertCircle, Loader2, Layers, ChevronRight, Trash2
} from 'lucide-react'

const PROCESSING_STEPS = [
  { label: 'Downloading & extracting audio', pct: 10 },
  { label: 'Transcribing with Whisper AI', pct: 30 },
  { label: 'Generating summaries', pct: 50 },
  { label: 'Extracting key points & topics', pct: 65 },
  { label: 'Building structured notes', pct: 75 },
  { label: 'Creating knowledge graph', pct: 85 },
  { label: 'Generating quiz questions', pct: 92 },
  { label: 'Building search index', pct: 97 },
  { label: 'Finalising…', pct: 99 },
]

const FILE_ICONS: Record<string, React.ReactNode> = {
  video: <FileVideo size={18} className="text-[#9b5de5]" />,
  audio: <FileAudio size={18} className="text-[#ffb703]" />,
  pdf: <FileText size={18} className="text-[#ff6b6b]" />,
  docx: <FileText size={18} className="text-[#00f5d4]" />,
  pptx: <Presentation size={18} className="text-[#b5e550]" />,
  youtube: <Youtube size={18} className="text-[#ff6b6b]" />,
}

function formatDuration(secs: number) {
  if (!secs) return null
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

// ── Animated Processing Card ──────────────────────────────────────────────────
function ProcessingCard({ lecture }: { lecture: any }) {
  const [stepIdx, setStepIdx] = useState(0)
  const [dots, setDots] = useState('.')

  useEffect(() => {
    const t = setInterval(() =>
      setStepIdx(i => Math.min(i + 1, PROCESSING_STEPS.length - 1)), 5000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    const t = setInterval(() =>
      setDots(d => d.length >= 3 ? '.' : d + '.'), 500)
    return () => clearInterval(t)
  }, [])

  const step = PROCESSING_STEPS[stepIdx]
  const isPending = lecture.status === 'pending'

  return (
    <div className="rounded-2xl overflow-hidden border border-[rgba(155,93,229,0.35)] bg-[#13142a]">
      {/* Animated top stripe */}
      <div style={{
        height: 3,
        background: 'linear-gradient(90deg,#9b5de5,#00f5d4,#ffb703,#9b5de5)',
        backgroundSize: '300% 100%',
        animation: 'barSlide 2.5s linear infinite',
      }} />
      <style>{`
        @keyframes barSlide {
          0%   { background-position: 0% 50%; }
          100% { background-position: 300% 50%; }
        }
        @keyframes ripple {
          0%   { transform:scale(1);   opacity:.7; }
          100% { transform:scale(2.6); opacity:0;  }
        }
      `}</style>

      <div className="p-5">
        {/* Title + badge */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[rgba(155,93,229,0.15)] flex items-center justify-center flex-shrink-0">
              {FILE_ICONS[lecture.file_type] || <FileText size={18} className="text-[#9395b8]" />}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-600 text-white truncate max-w-[170px]"
                style={{ fontFamily: 'Syne, sans-serif' }}>
                {lecture.title}
              </h3>
              <p className="text-[10px] text-[#6a6d99] uppercase tracking-wider mt-0.5">
                {lecture.file_type}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[rgba(155,93,229,0.1)] border border-[rgba(155,93,229,0.25)] flex-shrink-0">
            <div className="relative w-2 h-2 flex-shrink-0">
              <div className="w-2 h-2 rounded-full bg-[#9b5de5]" />
              <div className="absolute inset-0 rounded-full bg-[#9b5de5]"
                style={{ animation: 'ripple 1.4s ease-out infinite' }} />
            </div>
            <span className="text-[10px] font-600 text-[#9b5de5] whitespace-nowrap">
              {isPending ? 'Queued' : 'Processing'}
            </span>
          </div>
        </div>

        {/* Progress */}
        {isPending ? (
          <div className="mb-3">
            <p className="text-xs text-[#ffb703] mb-2 flex items-center gap-1.5">
              <Loader2 size={11} className="animate-spin flex-shrink-0" />
              Waiting in queue{dots}
            </p>
            <div className="h-1.5 rounded-full bg-[rgba(255,183,3,0.1)] overflow-hidden">
              <div className="h-full w-[12%] rounded-full bg-[#ffb703] animate-pulse" />
            </div>
          </div>
        ) : (
          <div className="mb-3">
            <p className="text-xs text-[#9395b8] mb-2 flex items-center gap-1.5">
              <Loader2 size={11} className="animate-spin text-[#9b5de5] flex-shrink-0" />
              <span className="truncate">{step.label}{dots}</span>
            </p>
            <div className="h-1.5 rounded-full bg-[rgba(155,93,229,0.12)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-[4500ms] ease-in-out"
                style={{
                  width: `${step.pct}%`,
                  background: 'linear-gradient(90deg, #9b5de5, #00f5d4)',
                }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-[#6a6d99] mt-1">
              <span>AI Processing</span>
              <span>~{step.pct}%</span>
            </div>
          </div>
        )}

        {/* Step checklist */}
        <div className="space-y-1.5 mt-3 border-t border-[rgba(147,149,184,0.06)] pt-3">
          {PROCESSING_STEPS.slice(0, 5).map((s, i) => (
            <div key={i} className="flex items-center gap-2 text-[10px]">
              {i < stepIdx
                ? <CheckCircle2 size={10} className="text-[#00f5d4] flex-shrink-0" />
                : i === stepIdx
                  ? <Loader2 size={10} className="animate-spin text-[#9b5de5] flex-shrink-0" />
                  : <div className="w-2.5 h-2.5 rounded-full border border-[rgba(147,149,184,0.15)] flex-shrink-0" />
              }
              <span className={i <= stepIdx ? 'text-[#9395b8]' : 'text-[#2a2b48]'}>{s.label}</span>
            </div>
          ))}
        </div>

        {lecture.duration_seconds > 0 && (
          <div className="flex items-center gap-1 mt-3 text-[10px] text-[#6a6d99]">
            <Clock size={10} />
            {formatDuration(lecture.duration_seconds)} of content
          </div>
        )}
      </div>
    </div>
  )
}

// ── Ready Card ────────────────────────────────────────────────────────────────
function ReadyCard({ lecture }: { lecture: any }) {
  const icon = FILE_ICONS[lecture.file_type] || <FileText size={16} className="text-[#9395b8]" />
  const time = lecture.created_at
    ? formatDistanceToNow(new Date(lecture.created_at), { addSuffix: true }) : ''
  return (
    <Link href={`/lecture/${lecture.id}`}
      className="rounded-2xl p-5 border border-[rgba(147,149,184,0.1)] bg-[#13142a] hover:border-[rgba(0,245,212,0.25)] transition-all duration-200 group block">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[rgba(255,255,255,0.04)] flex items-center justify-center flex-shrink-0">
            {icon}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-600 text-white truncate max-w-[160px] group-hover:text-[#00f5d4] transition-colors"
              style={{ fontFamily: 'Syne, sans-serif' }}>
              {lecture.title}
            </h3>
            <p className="text-[10px] text-[#6a6d99] uppercase tracking-wider mt-0.5">
              {lecture.file_type}
            </p>
          </div>
        </div>
        <span className="badge badge-completed flex-shrink-0">
          <CheckCircle2 size={9} /> Ready
        </span>
      </div>
      {lecture.short_summary && (
        <p className="text-xs text-[#9395b8] line-clamp-2 mb-3 leading-relaxed">
          {lecture.short_summary}
        </p>
      )}
      <div className="flex items-center justify-between text-[10px] text-[#6a6d99]">
        <div className="flex items-center gap-3">
          {formatDuration(lecture.duration_seconds) && (
            <span className="flex items-center gap-1"><Clock size={10} />{formatDuration(lecture.duration_seconds)}</span>
          )}
          {lecture.topics?.length > 0 && (
            <span className="flex items-center gap-1"><Layers size={10} />{lecture.topics.length} topics</span>
          )}
        </div>
        <span className="flex items-center gap-1">
          {time}
          <ChevronRight size={10} className="group-hover:translate-x-0.5 transition-transform" />
        </span>
      </div>
    </Link>
  )
}

// ── Failed Card ───────────────────────────────────────────────────────────────
function FailedCard({ lecture, onDelete }: { lecture: any; onDelete: (id: string) => void }) {
  return (
    <div className="rounded-2xl p-5 border border-[rgba(255,107,107,0.2)] bg-[#13142a]">
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[rgba(255,107,107,0.1)] flex items-center justify-center flex-shrink-0">
            <AlertCircle size={16} className="text-[#ff6b6b]" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-600 text-white truncate max-w-[150px]"
              style={{ fontFamily: 'Syne, sans-serif' }}>
              {lecture.title}
            </h3>
            <span className="badge badge-failed mt-1">Failed</span>
          </div>
        </div>
        <button onClick={() => onDelete(lecture.id)}
          className="p-1.5 rounded-lg text-[#6a6d99] hover:text-[#ff6b6b] hover:bg-[rgba(255,107,107,0.08)] transition-all flex-shrink-0">
          <Trash2 size={13} />
        </button>
      </div>
      <p className="text-xs text-[#ff6b6b] mt-2 leading-relaxed line-clamp-2">
        {lecture.error_message || 'Processing failed — try re-uploading'}
      </p>
    </div>
  )
}

// ── Main Dashboard ────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const { user } = useAuthStore()
  const [lectures, setLectures] = useState<any[]>([])
  const [analytics, setAnalytics] = useState<any>(null)
  const [firstLoad, setFirstLoad] = useState(true)  // true ONLY on very first fetch

  const fetchLectures = useCallback(async () => {
    const res = await lectureAPI.list({ limit: 20 })
    return res.data.lectures || []
  }, [])

  const fetchAnalytics = useCallback(async () => {
    const res = await analyticsAPI.get()
    return res.data
  }, [])

  // ── First load ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      try {
        const [lects, anal] = await Promise.all([fetchLectures(), fetchAnalytics()])
        setLectures(lects)
        setAnalytics(anal)
      } catch (e) {
        console.error('Dashboard load error:', e)
      } finally {
        setFirstLoad(false)  // ← always runs, even on error
      }
    }
    init()
  }, [fetchLectures, fetchAnalytics])

  // ── Continuous poll — never touches firstLoad ───────────────────────────────
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const lects = await fetchLectures()
        setLectures(lects)
        const stillProcessing = lects.some(
          (l: any) => l.status === 'pending' || l.status === 'processing'
        )
        if (!stillProcessing) clearInterval(interval)
      } catch {
        clearInterval(interval)
      }
    }, 4000)
    return () => clearInterval(interval)
  }, [fetchLectures])

  const handleDelete = async (id: string) => {
    try {
      await uploadAPI.deleteLecture(id)
      setLectures(prev => prev.filter(l => l.id !== id))
      toast.success('Deleted')
    } catch {
      toast.error('Failed to delete')
    }
  }

  const handleRefresh = async () => {
    try {
      const [lects, anal] = await Promise.all([fetchLectures(), fetchAnalytics()])
      setLectures(lects)
      setAnalytics(anal)
      toast.success('Refreshed')
    } catch {
      toast.error('Refresh failed')
    }
  }

  const processing = lectures.filter(l => l.status === 'pending' || l.status === 'processing')
  const ready = lectures.filter(l => l.status === 'completed')
  const failed = lectures.filter(l => l.status === 'failed')

  const stats = [
    { icon: BookOpen, label: 'Total Lectures', value: analytics?.total_lectures ?? 0, color: '#00f5d4', bg: 'rgba(0,245,212,0.08)' },
    { icon: Clock, label: 'Hours Studied', value: `${analytics?.total_hours ?? 0}h`, color: '#ffb703', bg: 'rgba(255,183,3,0.08)' },
    { icon: Brain, label: 'Quizzes Taken', value: analytics?.quizzes_taken ?? 0, color: '#9b5de5', bg: 'rgba(155,93,229,0.08)' },
    { icon: TrendingUp, label: 'Avg Quiz Score', value: `${analytics?.avg_quiz_score ?? 0}%`, color: '#b5e550', bg: 'rgba(181,229,80,0.08)' },
  ]

  return (
    <AppShell>
      <div className="p-6 max-w-7xl mx-auto page-enter">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="font-display text-2xl font-700 text-white">
              Welcome back, <span className="gradient-text">{user?.name?.split(' ')[0]}</span> 👋
            </h1>
            <p className="text-sm text-[#9395b8] mt-1">Here's your learning overview</p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={handleRefresh} className="btn-secondary p-2.5" title="Refresh">
              <RefreshCw size={15} />
            </button>
            <Link href="/upload" className="btn-primary">
              <Plus size={16} /> New Lecture
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {stats.map(({ icon: Icon, label, value, color, bg }) => (
            <div key={label} className="glass rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-[#9395b8] font-500">{label}</span>
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: bg }}>
                  <Icon size={15} style={{ color }} />
                </div>
              </div>
              <p className="font-display text-2xl font-700 text-white">{value}</p>
            </div>
          ))}
        </div>

        {/* Processing section — always visible if any processing */}
        {processing.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="relative w-2.5 h-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-[#9b5de5]" />
                <div className="absolute inset-0 rounded-full bg-[#9b5de5]"
                  style={{ animation: 'ripple 1.4s ease-out infinite' }} />
              </div>
              <h2 className="font-display text-base font-700 text-white">
                Currently Processing ({processing.length})
              </h2>
              <span className="text-xs text-[#9395b8]">— AI is working on your content</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {processing.map(l => <ProcessingCard key={l.id} lecture={l} />)}
            </div>
          </div>
        )}

        {/* Recent lectures */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-base font-700 text-white">Recent Lectures</h2>
          <Link href="/analytics"
            className="text-xs text-[#9395b8] hover:text-[#00f5d4] transition-colors flex items-center gap-1">
            <BarChart3 size={12} /> View Analytics
          </Link>
        </div>

        {firstLoad ? (
          // Only show skeletons on the very first load
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[0, 1, 2].map(i => (
              <div key={i} className="rounded-2xl h-36 bg-[#13142a] animate-pulse border border-[rgba(147,149,184,0.06)]" />
            ))}
          </div>
        ) : ready.length === 0 && failed.length === 0 && processing.length === 0 ? (
          <div className="glass rounded-2xl p-16 text-center">
            <div className="w-16 h-16 rounded-2xl bg-[rgba(0,245,212,0.08)] flex items-center justify-center mx-auto mb-4">
              <Upload size={28} className="text-[#00f5d4]" />
            </div>
            <h3 className="font-display text-lg font-600 text-white mb-2">No lectures yet</h3>
            <p className="text-sm text-[#9395b8] mb-6">Upload your first lecture to get started</p>
            <Link href="/upload" className="btn-primary inline-flex">
              <Plus size={16} /> Upload Lecture
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {failed.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {failed.map(l => <FailedCard key={l.id} lecture={l} onDelete={handleDelete} />)}
              </div>
            )}
            {ready.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {ready.map(l => <ReadyCard key={l.id} lecture={l} />)}
              </div>
            )}
            {ready.length === 0 && failed.length === 0 && processing.length > 0 && (
              <div className="glass rounded-2xl p-8 text-center">
                <p className="text-sm text-[#9395b8]">
                  Your lecture is being processed above ↑ — it will appear here when ready
                </p>
              </div>
            )}
          </div>
        )}

        {/* Quick actions */}
        {(ready.length > 0 || processing.length > 0) && (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { href: '/upload', icon: Upload, label: 'Upload New', desc: 'Add video, audio, or document', color: '#00f5d4' },
              { href: '/chat', icon: Zap, label: 'Ask AI Tutor', desc: 'Chat about any lecture', color: '#9b5de5' },
              { href: '/analytics', icon: BarChart3, label: 'View Progress', desc: 'Track your learning journey', color: '#ffb703' },
            ].map(({ href, icon: Icon, label, desc, color }) => (
              <Link key={href} href={href}
                className="glass rounded-2xl p-5 hover:border-[rgba(0,245,212,0.2)] transition-all group">
                <Icon size={20} style={{ color }} className="mb-3" />
                <h3 className="font-display text-sm font-600 text-white mb-1">{label}</h3>
                <p className="text-xs text-[#9395b8]">{desc}</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  )
}