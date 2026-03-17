'use client'
import { useState, useCallback, useEffect, useMemo } from 'react'
import { useDropzone } from 'react-dropzone'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import AppShell from '@/components/layout/AppShell'
import { uploadAPI } from '@/lib/api'
import {
  Upload, Youtube, FileVideo, FileAudio, FileText,
  Presentation, CloudUpload, X, Loader2, Link2
} from 'lucide-react'

const YT_STEPS = [
  'Connecting to YouTube…',
  'Downloading audio stream…',
  'Transcribing with Whisper AI…',
  'Generating AI summary…',
  'Building knowledge graph…',
  'Almost done…',
]

const FILE_STEPS = [
  'Uploading file…',
  'Extracting content…',
  'Processing with AI…',
  'Generating summary…',
  'Finalising…',
]

function ProcessingOverlay({ steps, isYoutube }: { steps: string[]; isYoutube: boolean }) {
  const [currentStep, setCurrentStep] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentStep((prev) => (prev < steps.length - 1 ? prev + 1 : prev))
    }, 4000)
    return () => clearInterval(interval)
  }, [steps.length])

  const particles = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        left: `${(i * 8.33).toFixed(1)}%`,
        animDelay: `${(i * 0.4).toFixed(1)}s`,
        animDuration: `${4 + (i % 3)}s`,
        size: `${2 + (i % 3)}px`,
        color: i % 3 === 0 ? '#9b5de5' : i % 3 === 1 ? '#ffb703' : '#00f5d4',
      })),
    []
  )

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      background: 'rgba(8,9,21,0.92)',
      backdropFilter: 'blur(12px)',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      gap: 24,
    }}>
      <style>{`
        @keyframes floatUp {
          0%   { transform: translateY(0)   scale(1);   opacity: 0.8; }
          100% { transform: translateY(-80vh) scale(0.5); opacity: 0; }
        }
        @keyframes spin360 {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        @keyframes shimmer {
          0%   { background-position: -200% 0; }
          100% { background-position:  200% 0; }
        }
        @keyframes fadeSlide {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* Floating particles */}
      {particles.map((p, i) => (
        <div key={i} style={{
          position: 'fixed',
          left: p.left,
          bottom: -10,
          width: p.size,
          height: p.size,
          borderRadius: '50%',
          background: p.color,
          animation: `floatUp ${p.animDuration} ${p.animDelay} ease-in infinite`,
          pointerEvents: 'none',
        }} />
      ))}

      {/* Spinning ring with icon */}
      <div style={{ position: 'relative', width: 80, height: 80 }}>
        <div style={{
          position: 'absolute', inset: 0,
          borderRadius: '50%',
          border: '2px solid transparent',
          borderTopColor: isYoutube ? '#ff0033' : '#00f5d4',
          borderRightColor: '#9b5de5',
          animation: 'spin360 1.2s linear infinite',
        }} />
        <div style={{
          position: 'absolute', inset: 8,
          borderRadius: '50%',
          background: 'rgba(30,31,58,0.9)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {isYoutube
            ? <Youtube size={28} color="#ff0033" />
            : <Upload size={28} color="#00f5d4" />}
        </div>
      </div>

      {/* Shimmer bar */}
      <div style={{
        width: 280, height: 4, borderRadius: 2,
        background: 'linear-gradient(90deg, #1e1f3a 25%, #9b5de5 50%, #00f5d4 75%, #1e1f3a)',
        backgroundSize: '200% 100%',
        animation: 'shimmer 1.8s linear infinite',
      }} />

      {/* Steps */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        {steps.map((step, i) => {
          if (i > currentStep + 1) return null
          return (
            <div key={i} style={{
              fontSize: i === currentStep ? 15 : 12,
              fontWeight: i === currentStep ? 600 : 400,
              color: i < currentStep ? '#00f5d4' : i === currentStep ? '#f0f0f4' : '#6a6d99',
              animation: i === currentStep ? 'fadeSlide 0.4s ease' : 'none',
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              {i < currentStep && <span style={{ color: '#00f5d4' }}>✓</span>}
              {step}
            </div>
          )
        })}
      </div>

      <p style={{
        fontSize: 12, color: '#6a6d99',
        textAlign: 'center', lineHeight: 1.6, maxWidth: 280,
      }}>
        Uploading is done — AI is processing in the background.<br />
        You'll be redirected to your dashboard now.
      </p>
    </div>
  )
}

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

export default function UploadPage() {
  const router = useRouter()
  const [tab, setTab] = useState<'file' | 'youtube'>('file')
  const [files, setFiles] = useState<File[]>([])
  const [language, setLanguage] = useState('english')
  const [title, setTitle] = useState('')
  const [youtubeUrl, setYoutubeUrl] = useState('')
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)

  const onDrop = useCallback((accepted: File[]) => {
    setFiles((prev) => [...prev, ...accepted].slice(0, 5))
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPT,
    maxSize: 500 * 1024 * 1024,
    onDropRejected: (rejected) => {
      rejected.forEach((r) => {
        const err = r.errors[0]
        if (err.code === 'file-too-large') toast.error('File too large (max 500MB)')
        else toast.error(`Rejected: ${err.message}`)
      })
    },
  })

  const removeFile = (idx: number) => setFiles((f) => f.filter((_, i) => i !== idx))

  const handleFileUpload = async () => {
    if (!files.length) return toast.error('Please select a file')
    setUploading(true)
    setProgress(0)
    try {
      const file = files[0]
      const fd = new FormData()
      fd.append('file', file)
      fd.append('language', language)
      if (title) fd.append('title', title)

      const res = await uploadAPI.uploadFile(fd, setProgress)
      // Instantly queue — no polling needed here, dashboard handles it
      toast.success(`"${res.data.title}" queued for processing!`)
      setTimeout(() => router.push('/dashboard'), 1500)
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Upload failed')
      setUploading(false)
    }
  }

  const handleYoutubeUpload = async () => {
    if (!youtubeUrl.trim()) return toast.error('Please enter a YouTube URL')
    if (!youtubeUrl.includes('youtube.com') && !youtubeUrl.includes('youtu.be')) {
      return toast.error('Please enter a valid YouTube URL')
    }
    // Block playlists
    if (youtubeUrl.includes('list=') && !youtubeUrl.includes('watch?v=')) {
      return toast.error('Playlists are not supported. Please paste a single video URL.')
    }
    setUploading(true)
    try {
      const res = await uploadAPI.uploadYoutube({
        youtube_url: youtubeUrl,
        title: title || undefined,
        language,
      })
      // Instantly queue — redirect immediately, dashboard shows processing card
      toast.success(`"${res.data.title}" queued for processing!`)
      setTimeout(() => router.push('/dashboard'), 1500)
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to process YouTube URL')
      setUploading(false)
    }
  }

  return (
    <AppShell>
      {/* Processing overlay — shown briefly before redirect */}
      {uploading && (
        <ProcessingOverlay
          steps={tab === 'youtube' ? YT_STEPS : FILE_STEPS}
          isYoutube={tab === 'youtube'}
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
              value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-600 text-[#9395b8] uppercase tracking-wider mb-2">
              Summary Language
            </label>
            <div className="grid grid-cols-4 gap-2">
              {LANGS.map((l) => (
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
                  : 'border-[rgba(147,149,184,0.2)] hover:border-[rgba(0,245,212,0.3)] hover:bg-[rgba(0,245,212,0.02)]'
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

            {uploading && progress > 0 && (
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
                ? <><Loader2 size={16} className="animate-spin" /> Uploading…</>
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
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)} />
              </div>
              <p className="text-xs text-[#9395b8] mt-2">
                Single video URLs only. No playlists.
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
          <p className="text-xs font-600 text-[#9395b8] uppercase tracking-wider mb-3">
            Supported Formats
          </p>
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