'use client'
import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'
import {
  FileVideo, FileAudio, FileText, Presentation,
  Youtube, Clock, Layers, ChevronRight, Loader2,
  CheckCircle2, AlertCircle, Timer
} from 'lucide-react'

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { cls: string; label: string; icon: React.ReactNode }> = {
    pending:    { cls: 'badge-pending',    label: 'Pending',    icon: <Timer size={10} /> },
    processing: { cls: 'badge-processing', label: 'Processing', icon: <Loader2 size={10} className="animate-spin" /> },
    completed:  { cls: 'badge-completed',  label: 'Ready',      icon: <CheckCircle2 size={10} /> },
    failed:     { cls: 'badge-failed',     label: 'Failed',     icon: <AlertCircle size={10} /> },
  }
  const s = map[status] || map['pending']
  return (
    <span className={`badge ${s.cls}`}>
      {s.icon}
      {s.label}
    </span>
  )
}

const fileTypeIcon: Record<string, React.ReactNode> = {
  video:   <FileVideo size={16} className="text-[#9b5de5]" />,
  audio:   <FileAudio size={16} className="text-[#ffb703]" />,
  pdf:     <FileText size={16} className="text-[#ff6b6b]" />,
  docx:    <FileText size={16} className="text-[#00f5d4]" />,
  pptx:    <Presentation size={16} className="text-[#b5e550]" />,
  youtube: <Youtube size={16} className="text-[#ff6b6b]" />,
}

function formatDuration(secs: number): string {
  if (!secs) return ''
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

interface Lecture {
  id: string
  title: string
  file_type: string
  status: string
  created_at: string
  short_summary?: string
  duration_seconds?: number
  topics?: Array<{ title: string }>
}

export function LectureCard({ lecture }: { lecture: Lecture }) {
  const icon = fileTypeIcon[lecture.file_type] || <FileText size={16} className="text-[#9395b8]" />
  const duration = formatDuration(lecture.duration_seconds || 0)
  const time = lecture.created_at
    ? formatDistanceToNow(new Date(lecture.created_at), { addSuffix: true })
    : ''

  return (
    <Link href={`/lecture/${lecture.id}`}
      className="glass rounded-2xl p-5 hover:border-[rgba(0,245,212,0.25)] transition-all duration-200 group block">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[rgba(255,255,255,0.04)] flex items-center justify-center flex-shrink-0">
            {icon}
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-sm font-600 text-white truncate max-w-[200px] group-hover:text-[#00f5d4] transition-colors">
              {lecture.title}
            </h3>
            <p className="text-[10px] text-[#6a6d99] uppercase tracking-wider mt-0.5">
              {lecture.file_type}
            </p>
          </div>
        </div>
        <StatusBadge status={lecture.status} />
      </div>

      {lecture.short_summary && (
        <p className="text-xs text-[#9395b8] line-clamp-2 mb-3 leading-relaxed">
          {lecture.short_summary}
        </p>
      )}

      {lecture.status === 'processing' && (
        <div className="h-1 rounded-full bg-[rgba(155,93,229,0.15)] overflow-hidden mb-3">
          <div className="h-full rounded-full bg-[#9b5de5] animate-pulse" style={{ width: '60%' }} />
        </div>
      )}

      <div className="flex items-center justify-between text-[10px] text-[#6a6d99]">
        <div className="flex items-center gap-3">
          {duration && (
            <span className="flex items-center gap-1">
              <Clock size={10} />
              {duration}
            </span>
          )}
          {lecture.topics && lecture.topics.length > 0 && (
            <span className="flex items-center gap-1">
              <Layers size={10} />
              {lecture.topics.length} topics
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <span>{time}</span>
          <ChevronRight size={10} className="group-hover:translate-x-0.5 transition-transform" />
        </div>
      </div>
    </Link>
  )
}
