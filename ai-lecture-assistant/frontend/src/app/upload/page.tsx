'use client'
import { useState, useCallback, useEffect, useMemo } from 'react'
import { useDropzone } from 'react-dropzone'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import AppShell from '@/components/layout/AppShell'
import { uploadAPI, lectureAPI } from '@/lib/api'
import {
  Upload, Youtube, FileVideo, FileAudio, FileText,
  Presentation, CloudUpload, X, Loader2, Link2, CheckCircle2
} from 'lucide-react'

// ── Processing steps ──────────────────────────────────────────────────────────
const YT_STEPS = [
  { label: 'Connecting to YouTube', pct: 5 },
  { label: 'Downloading audio stream', pct: 15 },
  { label: 'Transcribing with Whisper AI', pct: 35 },
  { label: 'Generating AI summary', pct: 55 },
  { label: 'Extracting key points', pct: 65 },
  { label: 'Building structured notes', pct: 75 },
  { label: 'Creating knowledge graph', pct: 85 },
  { label: 'Generating quiz questions', pct: 93 },
  { label: 'Building search index', pct: 97 },
  { label: 'Finalising…', pct: 99 },
]

const FILE_STEPS = [
  { label: 'Uploading file', pct: 10 },
  { label: 'Extracting content', pct: 25 },
  { label: 'Transcribing / parsing', pct: 40 },
  { label: 'Generating AI summary', pct: 55 },
  { label: 'Extracting key points', pct: 68 },
  { label: 'Building structured notes', pct: 78 },
  { label: 'Creating knowledge graph', pct: 87 },
  { label: 'Generating quiz questions', pct: 94 },
  { label: 'Building search index', pct: 98 },
  { label: 'Finalising…', pct: 99 },
]

// ── Full-screen processing overlay ───────────────────────────────────────────
function ProcessingOverlay({
  steps, isYoutube, title, done
}: {
  steps: typeof YT_STEPS
  isYoutube: boolean
  title: string
  done: boolean
}) {
  const [stepIdx, setStepIdx] = useState(0)
  const [dots, setDots] = useState('.')

  // Advance steps every 5s
  useEffect(() => {
    if (done) return
    const t = setInterval(() =>
      setStepIdx(i => Math.min(i + 1, steps.length - 1)), 5000)
    return () => clearInterval(t)
  }, [done, steps.length])

  useEffect(() => {
    const t = setInterval(() =>
      setDots(d => d.length >= 3 ? '.' : d + '.'), 500)
    return () => clearInterval(t)
  }, [])

  const particles = useMemo(() =>
    Array.from({ length: 14 }, (_, i) => ({
      left: `${(i * 7.14).toFixed(1)}%`,
      delay: `${(i * 0.35).toFixed(1)}s`,
      duration: `${4 + (i % 3)}s`,
      size: `${2 + (i % 3)}px`,
      color: i % 3 === 0 ? '#9b5de5' : i % 3 === 1 ? '#ffb703' : '#00f5d4',
    })), [])

  const currentStep = done ? steps[steps.length - 1] : steps[stepIdx]
  const pct = done ? 100 : currentStep.pct

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      background: 'rgba(8,9,21,0.95)',
      backdropFilter: 'blur(16px)',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      gap: 0,
    }}>
      <style>{`
        @keyframes floatUp {
          0%   { transform:translateY(0) scale(1);    opacity:0; }
          10%  { opacity:0.4; }
          90%  { opacity:0.4; }
          100% { transform:translateY(-95vh) scale(0); opacity:0; }
        }
        @keyframes spinRing {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        @keyframes shimmerBar {
          0%   { background-position: -200% 0; }
          100% { background-position:  200% 0; }
        }
        @keyframes fadeUp {
          from { opacity:0; transform:translateY(6px); }
          to   { opacity:1; transform:translateY(0); }
        }
        @keyframes completePulse {
          0%,100% { transform:scale(1); }
          50%     { transform:scale(1.08); }
        }
      `}</style>

      {/* Floating particles */}
      {particles.map((p, i) => (
        <div key={i} style={{
          position: 'fixed', left: p.left, bottom: -10,
          width: p.size, height: p.size,
          borderRadius: '50%', background: p.color,
          animation: `floatUp ${p.duration} ${p.delay} ease-in infinite`,
          pointerEvents: 'none',
        }} />
      ))}

      {/* Spinning ring + icon */}
      <div style={{ position: 'relative', width: 90, height: 90, marginBottom: 28 }}>
        {!done && (
          <div style={{
            position: 'absolute', inset: 0, borderRadius: '50%',
            border: '2.5px solid transparent',
            borderTopColor: isYoutube ? '#ff0033' : '#00f5d4',
            borderRightColor: '#9b5de5',
            animation: 'spinRing 1.1s linear infinite',
          }} />
        )}
        <div style={{
          position: 'absolute', inset: done ? 0 : 10,
          borderRadius: '50%',
          background: 'rgba(30,31,58,0.9)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          animation: done ? 'completePulse 1s ease-in-out infinite' : 'none',
          border: done ? '2px solid #00f5d4' : 'none',
        }}>
          {done
            ? <CheckCircle2 size={32} color="#00f5d4" />
            : isYoutube
              ? <Youtube size={28} color="#ff0033" />
              : <Upload size={28} color="#00f5d4" />
          }
        </div>
      </div>

      {/* Title */}
      {title && (
        <p style={{
          fontSize: 13, color: '#9395b8', marginBottom: 6,
          maxWidth: 320, textAlign: 'center', lineHeight: 1.4,
        }}>
          {title}
        </p>
      )}

      {/* Status text */}
      <p style={{
        fontSize: done ? 18 : 15,
        fontWeight: 700,
        color: done ? '#00f5d4' : '#f0f0f4',
        marginBottom: 20,
        fontFamily: 'Syne, sans-serif',
        animation: 'fadeUp 0.4s ease',
        textAlign: 'center',
      }}>
        {done ? '✅ Processing Complete!' : `${currentStep.label}${dots}`}
      </p>

      {/* Progress bar */}
      <div style={{
        width: 300, height: 6, borderRadius: 3,
        background: 'rgba(147,149,184,0.1)',
        overflow: 'hidden', marginBottom: 8,
      }}>
        <div style={{
          height: '100%',
          width: `${pct}%`,
          borderRadius: 3,
          background: done
            ? '#00f5d4'
            : 'linear-gradient(90deg, #9b5de5, #00f5d4)',
          transition: 'width 4s ease-in-out',
        }} />
      </div>

      {/* Percentage */}
      <p style={{ fontSize: 12, color: '#6a6d99', marginBottom: 28 }}>
        {done ? '100% — Redirecting…' : `${pct}% complete`}
      </p>

      {/* Step checklist */}
      <div style={{
        display: 'flex', flexDirection: 'column', gap: 6,
        alignItems: 'flex-start', minWidth: 260,
      }}>
        {steps.slice(0, 6).map((s, i) => (
          <div key={i} style={{
            display: 'flex', alignItems: 'center', gap: 8,
            fontSize: 11, opacity: i <= stepIdx || done ? 1 : 0.3,
          }}>
            {i < stepIdx || done
              ? <span style={{ color: '#00f5d4', fontSize: 12 }}>✓</span>
              : i === stepIdx
                ? <div style={{
                  width: 8, height: 8, borderRadius: '50%',
                  background: '#9b5de5', flexShrink: 0,
                }} />
                : <div style={{
                  width: 8, height: 8, borderRadius: '50%',
                  border: '1px solid rgba(147,149,184,0.3)', flexShrink: 0,
                }} />
            }
            <span style={{ color: i <= stepIdx || done ? '#9395b8' : '#3a3b5c' }}>
              {s.label}
            </span>
          </div>
        ))}
      </div>

      {!done && (
        <p style={{
          marginTop: 28, fontSize: 11, color: '#6a6d99',
          textAlign: 'center', maxWidth: 280, lineHeight: 1.6,
        }}>
          Please keep this tab open until processing completes ☕
        </p>
      )}
    </div>
  )
}

// ── Accept types ──────────────────────────────────────────────────────────────
const ACCEPT = {
  'video/*': ['.mp4', '.avi', '.mov', '.mkv', '.webm'],
  'audio/*': ['.mp3', '.wav', '.m4a', '.ogg', '.flac'],
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
}

const LANGS = [
  { value: 'english', label: '🇬🇧 English' },
  { value: 'hindi', label: '🇮🇳 Hindi' },
  { value: 'kannada', label: '🇮🇳 Kannada' },
  { value: 'tamil', label: '🇮🇳 Tamil' },
]

function FileIcon({ type }: { type: string }) {
  if (type.startsWith('video/')) return <FileVideo size={20} className="text-[#9b5de5]" />
  if (type.startsWith('audio/')) return <FileAudio size={20} className="text-[#ffb703]" />
  if (type === 'application/pdf') return <FileText size={20} className="text-[#ff6b6b]" />
  return <Presentation size={20} className="text-[#b5e550]" />
}

function formatSize(bytes: number) {
  if (bytes > 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${(bytes / 1024).toFixed(0)} KB`
}

// ── Poll until lecture is completed or failed ─────────────────────────────────
async function pollUntilDone(lectureId: string): Promise<'completed' | 'failed'> {
  while (true) {
    await new Promise(r => setTimeout(r, 3000))
    try {
      const res = await lectureAPI.getStatus(lectureId)
      const status = res.data.status
      if (status === 'completed' || status === 'failed') return status
    } catch {
      // ignore network errors during poll, keep trying
    }
  }
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function UploadPage() {
  const router = useRouter()
  const [tab, setTab] = useState<'file' | 'youtube'>('file')
  const [files, setFiles] = useState<File[]>([])
  const [language, setLanguage] = useState('english')
  const [title, setTitle] = useState('')
  const [youtubeUrl, setYoutubeUrl] = useState('')
  const [uploading, setUploading] = useState(false)
  const [processingDone, setProcessingDone] = useState(false)
  const [lectureTitle, setLectureTitle] = useState('')
  const [progress, setProgress] = useState(0)

  const onDrop = useCallback((accepted: File[]) => {
    setFiles(prev => [...prev, ...accepted].slice(0, 5))
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: ACCEPT, maxSize: 500 * 1024 * 1024,
    onDropRejected: rejected => {
      rejected.forEach(r => {
        const err = r.errors[0]
        if (err.code === 'file-too-large') toast.error('File too large (max 500MB)')
        else toast.error(`Rejected: ${err.message}`)
      })
    },
  })

  const removeFile = (idx: number) => setFiles(f => f.filter((_, i) => i !== idx))

  // ── File upload handler ───────────────────────────────────────────────────
  const handleFileUpload = async () => {
    if (!files.length) return toast.error('Please select a file')
    setUploading(true)
    setProcessingDone(false)
    setProgress(0)
    try {
      const file = files[0]
      const fd = new FormData()
      fd.append('file', file)
      fd.append('language', language)
      if (title) fd.append('title', title)

      const res = await uploadAPI.uploadFile(fd, setProgress)
      const lectureId = res.data.lecture_id
      setLectureTitle(res.data.title || file.name)

      // Poll until fully processed
      const status = await pollUntilDone(lectureId)

      if (status === 'completed') {
        setProcessingDone(true)
        await new Promise(r => setTimeout(r, 2000)) // show completion briefly
        router.push(`/lecture/${lectureId}`)
      } else {
        toast.error('Processing failed — please try again')
        setUploading(false)
      }
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Upload failed')
      setUploading(false)
    }
  }

  // ── YouTube upload handler ────────────────────────────────────────────────
  const handleYoutubeUpload = async () => {
    if (!youtubeUrl.trim()) return toast.error('Please enter a YouTube URL')
    if (!youtubeUrl.includes('youtube.com') && !youtubeUrl.includes('youtu.be'))
      return toast.error('Please enter a valid YouTube URL')
    if (youtubeUrl.includes('list=') && !youtubeUrl.includes('watch?v='))
      return toast.error('Playlists are not supported. Please paste a single video URL.')

    setUploading(true)
    setProcessingDone(false)
    try {
      const res = await uploadAPI.uploadYoutube({
        youtube_url: youtubeUrl,
        title: title || undefined,
        language,
      })
      const lectureId = res.data.lecture_id
      setLectureTitle(res.data.title || 'YouTube Video')

      // Poll until fully processed — overlay stays visible the whole time
      const status = await pollUntilDone(lectureId)

      if (status === 'completed') {
        setProcessingDone(true)
        await new Promise(r => setTimeout(r, 2000)) // show green completion for 2s
        router.push(`/lecture/${lectureId}`)         // go straight to lecture page
      } else {
        toast.error('Processing failed — please try again')
        setUploading(false)
      }
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to process YouTube URL')
      setUploading(false)
    }
  }

  return (
    <AppShell>
      {/* Overlay stays until processingDone + redirect */}
      {uploading && (
        <ProcessingOverlay
          steps={tab === 'youtube' ? YT_STEPS : FILE_STEPS}
          isYoutube={tab === 'youtube'}
          title={lectureTitle}
          done={processingDone}
        />
      )}

      <div className="p-6 max-w-3xl mx-auto page-enter">
        <div className="mb-8">
          <h1 className="font-display text-2xl font-700 text-white mb-1">Upload Lecture</h1>
          <p className="text-sm text-[#9395b8]">Upload any format — AI will handle the rest</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 p-1 rounded-xl bg-[#1e1f3a] mb-6 w-fit">
          {[
            { key: 'file', icon: Upload, label: 'File Upload' },
            { key: 'youtube', icon: Youtube, label: 'YouTube Link' },
          ].map(({ key, icon: Icon, label }) => (
            <button key={key} onClick={() => setTab(key as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-500 transition-all ${tab === key
                  ? 'bg-[rgba(0,245,212,0.1)] text-[#00f5d4] border border-[rgba(0,245,212,0.2)]'
                  : 'text-[#9395b8] hover:text-white'
                }`}>
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>

        {/* Options */}
        <div className="glass rounded-2xl p-6 mb-5 space-y-4">
          <div>
            <label className="block text-xs font-600 text-[#9395b8] uppercase tracking-wider mb-2">
              Title (optional)
            </label>
            <input className="input" placeholder="e.g. Neural Networks Lecture 3"
              value={title} onChange={e => setTitle(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-600 text-[#9395b8] uppercase tracking-wider mb-2">
              Summary Language
            </label>
            <div className="grid grid-cols-4 gap-2">
              {LANGS.map(l => (
                <button key={l.value} onClick={() => setLanguage(l.value)}
                  className={`py-2.5 px-3 rounded-xl text-sm font-500 transition-all border ${language === l.value
                      ? 'bg-[rgba(0,245,212,0.1)] text-[#00f5d4] border-[rgba(0,245,212,0.3)]'
                      : 'border-[rgba(147,149,184,0.15)] text-[#9395b8] hover:text-white hover:border-[rgba(147,149,184,0.3)]'
                    }`}>
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* File upload tab */}
        {tab === 'file' && (
          <>
            <div {...getRootProps()}
              className={`glass rounded-2xl border-2 border-dashed p-12 text-center cursor-pointer transition-all mb-5 ${isDragActive
                  ? 'border-[#00f5d4] bg-[rgba(0,245,212,0.05)]'
                  : 'border-[rgba(147,149,184,0.2)] hover:border-[rgba(0,245,212,0.3)]'
                }`}>
              <input {...getInputProps()} />
              <CloudUpload size={36} className={`mx-auto mb-4 ${isDragActive ? 'text-[#00f5d4]' : 'text-[#6a6d99]'}`} />
              <p className="font-600 text-white mb-1">
                {isDragActive ? 'Drop it here!' : 'Drag & drop or click to browse'}
              </p>
              <p className="text-xs text-[#9395b8]">
                MP4, AVI, MOV, MP3, WAV, PDF, DOCX, PPTX · Max 500MB
              </p>
            </div>

            {files.length > 0 && (
              <div className="space-y-3 mb-5">
                {files.map((f, i) => (
                  <div key={i} className="glass rounded-xl p-4 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[rgba(255,255,255,0.04)] flex items-center justify-center flex-shrink-0">
                      <FileIcon type={f.type} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-500 text-white truncate">{f.name}</p>
                      <p className="text-xs text-[#9395b8]">{formatSize(f.size)}</p>
                    </div>
                    <button onClick={() => removeFile(i)}
                      className="text-[#6a6d99] hover:text-[#ff6b6b] transition-colors p-1">
                      <X size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {uploading && progress > 0 && progress < 100 && (
              <div className="mb-5">
                <div className="flex justify-between text-xs text-[#9395b8] mb-1.5">
                  <span>Uploading…</span><span>{progress}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[rgba(0,245,212,0.1)] overflow-hidden">
                  <div className="h-full rounded-full bg-[#00f5d4] transition-all duration-300"
                    style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            <button onClick={handleFileUpload} disabled={uploading || !files.length}
              className="btn-primary w-full justify-center py-3 disabled:opacity-50 disabled:cursor-not-allowed">
              {uploading
                ? <><Loader2 size={16} className="animate-spin" /> Processing…</>
                : <><Upload size={16} /> Upload & Process</>}
            </button>
          </>
        )}

        {/* YouTube tab */}
        {tab === 'youtube' && (
          <>
            <div className="glass rounded-2xl p-6 mb-5">
              <label className="block text-xs font-600 text-[#9395b8] uppercase tracking-wider mb-2">
                YouTube URL
              </label>
              <div className="relative">
                <Link2 size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6a6d99]" />
                <input className="input pl-10" type="url"
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={youtubeUrl} onChange={e => setYoutubeUrl(e.target.value)} />
              </div>
              <p className="text-xs text-[#9395b8] mt-2">
                Single video URLs only — no playlists.
              </p>
            </div>

            <button onClick={handleYoutubeUpload} disabled={uploading || !youtubeUrl.trim()}
              className="btn-primary w-full justify-center py-3 disabled:opacity-50 disabled:cursor-not-allowed">
              {uploading
                ? <><Loader2 size={16} className="animate-spin" /> Processing…</>
                : <><Youtube size={16} /> Process YouTube Video</>}
            </button>
          </>
        )}

        {/* Supported formats */}
        <div className="mt-8 glass rounded-2xl p-5">
          <p className="text-xs font-600 text-[#9395b8] uppercase tracking-wider mb-3">Supported Formats</p>
          <div className="grid grid-cols-3 gap-3">
            {[
              { icon: FileVideo, label: 'Video', types: 'MP4, AVI, MOV, MKV', color: '#9b5de5' },
              { icon: FileAudio, label: 'Audio', types: 'MP3, WAV, M4A, OGG', color: '#ffb703' },
              { icon: FileText, label: 'Documents', types: 'PDF, DOCX, PPTX', color: '#00f5d4' },
            ].map(({ icon: Icon, label, types, color }) => (
              <div key={label} className="text-center">
                <Icon size={20} className="mx-auto mb-1.5" style={{ color }} />
                <p className="text-xs font-600 text-white">{label}</p>
                <p className="text-[10px] text-[#6a6d99] mt-0.5">{types}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  )
}