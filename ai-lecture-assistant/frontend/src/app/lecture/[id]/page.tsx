'use client'
import { useEffect, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import { StatusBadge } from '@/components/ui/LectureCard'
import { lectureAPI, quizAPI, uploadAPI } from '@/lib/api'
import Link from 'next/link'
import toast from 'react-hot-toast'
import {
  FileText, Clock, Layers, ArrowLeft, RefreshCw, MessageSquare,
  Network, BookOpen, Trash2, Loader2, Lightbulb, Tag,
  Timer, AlignLeft, HelpCircle, AlertTriangle, ChevronDown, ChevronUp
} from 'lucide-react'

type Tab = 'summary' | 'transcript' | 'notes' | 'topics' | 'timestamps' | 'quiz'

export default function LecturePage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [lecture, setLecture] = useState<any>(null)
  const [quiz, setQuiz] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('summary')
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({})
  const [quizSubmitted, setQuizSubmitted] = useState(false)
  const [quizResult, setQuizResult] = useState<any>(null)
  const [regenerating, setRegenerating] = useState(false)
  const [generatingQuiz, setGeneratingQuiz] = useState(false)
  const [showDebug, setShowDebug] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await lectureAPI.get(id)
      setLecture(res.data)
      if (res.data.status === 'completed') {
        try {
          const qRes = await quizAPI.get(id)
          setQuiz(qRes.data)
        } catch {
          setQuiz(null)
        }
      }
    } catch {
      toast.error('Lecture not found')
      router.push('/dashboard')
    } finally {
      setLoading(false)
    }
  }, [id, router])

  useEffect(() => { load() }, [load])

  // Poll while processing
  useEffect(() => {
    if (!lecture) return
    if (lecture.status !== 'pending' && lecture.status !== 'processing') return
    const t = setInterval(async () => {
      try {
        const res = await lectureAPI.getStatus(id)
        if (res.data.status !== lecture.status) {
          load()
          if (res.data.status === 'completed' || res.data.status === 'failed') {
            clearInterval(t)
          }
        }
      } catch { clearInterval(t) }
    }, 3000)
    return () => clearInterval(t)
  }, [lecture?.status, id, load])

  const handleDelete = async () => {
    if (!confirm('Delete this lecture?')) return
    try {
      await uploadAPI.deleteLecture(id)
      toast.success('Lecture deleted')
      router.push('/dashboard')
    } catch { toast.error('Failed to delete') }
  }

  const handleRegenAll = async () => {
    setRegenerating(true)
    try {
      await lectureAPI.regenerateSummary(id, {
        lecture_id: id,
        language: lecture.language || 'english',
      })
      await load()
      toast.success('Summary regenerated!')
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Failed to regenerate')
    } finally { setRegenerating(false) }
  }

  const handleGenerateQuiz = async () => {
    setGeneratingQuiz(true)
    try {
      const res = await quizAPI.regenerate(id, 10)
      setQuiz(res.data)
      toast.success('Quiz generated!')
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Failed to generate quiz')
    } finally { setGeneratingQuiz(false) }
  }

  const handleSubmitQuiz = async () => {
    if (!quiz) return
    const answers = quiz.questions.map((_: any, i: number) => quizAnswers[i] ?? -1)
    if (answers.includes(-1)) return toast.error('Please answer all questions first')
    try {
      const res = await quizAPI.submit({ quiz_id: quiz.id, answers })
      setQuizResult(res.data)
      setQuizSubmitted(true)
    } catch { toast.error('Failed to submit quiz') }
  }

  const formatDuration = (secs: number) => {
    if (!secs) return null
    const h = Math.floor(secs / 3600)
    const m = Math.floor((secs % 3600) / 60)
    return h > 0 ? `${h}h ${m}m` : `${m}m`
  }

  // Check if summary data is actually present
  const hasSummary = lecture?.short_summary || lecture?.detailed_summary || lecture?.key_points?.length > 0
  const hasTranscript = !!lecture?.transcript
  const hasNotes = lecture?.notes && Object.keys(lecture.notes).length > 0
  const hasTopics = lecture?.topics?.length > 0
  const hasTimestamps = lecture?.timestamps?.length > 0

  if (loading) return (
    <AppShell>
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="spinner mx-auto mb-3" style={{ width: 32, height: 32, borderWidth: 3 }} />
          <p className="text-sm text-[#9395b8]">Loading lecture…</p>
        </div>
      </div>
    </AppShell>
  )

  if (!lecture) return null

  const tabs: { key: Tab; icon: React.ReactNode; label: string }[] = [
    { key: 'summary',    icon: <AlignLeft size={14} />,  label: 'Summary' },
    { key: 'transcript', icon: <FileText size={14} />,   label: 'Transcript' },
    { key: 'notes',      icon: <BookOpen size={14} />,   label: 'Notes' },
    { key: 'topics',     icon: <Layers size={14} />,     label: 'Topics' },
    { key: 'timestamps', icon: <Timer size={14} />,      label: 'Timestamps' },
    { key: 'quiz',       icon: <HelpCircle size={14} />, label: 'Quiz' },
  ]

  return (
    <AppShell>
      <div className="p-6 max-w-5xl mx-auto page-enter">
        {/* Back */}
        <Link href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-[#9395b8] hover:text-white transition-colors mb-6">
          <ArrowLeft size={15} /> Back to Dashboard
        </Link>

        {/* Header */}
        <div className="glass rounded-2xl p-6 mb-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-2">
                <StatusBadge status={lecture.status} />
                <span className="text-xs text-[#6a6d99] uppercase tracking-wider">{lecture.file_type}</span>
              </div>
              <h1 className="font-display text-2xl font-700 text-white mb-2">{lecture.title}</h1>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#9395b8]">
                {formatDuration(lecture.duration_seconds) && (
                  <span className="flex items-center gap-1.5"><Clock size={12} /> {formatDuration(lecture.duration_seconds)}</span>
                )}
                {hasTopics && (
                  <span className="flex items-center gap-1.5"><Layers size={12} /> {lecture.topics.length} topics</span>
                )}
                {lecture.language && (
                  <span className="flex items-center gap-1.5"><Tag size={12} /> {lecture.language}</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <Link href={`/chat?lecture=${id}`} className="btn-secondary p-2.5" title="Chat">
                <MessageSquare size={15} />
              </Link>
              <Link href={`/knowledge-graph?lecture=${id}`} className="btn-secondary p-2.5" title="Knowledge Graph">
                <Network size={15} />
              </Link>
              <button onClick={handleRegenAll} disabled={regenerating || lecture.status !== 'completed'}
                className="btn-secondary p-2.5" title="Regenerate AI content">
                {regenerating ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
              </button>
              <button onClick={handleDelete}
                className="p-2.5 rounded-xl border border-[rgba(255,107,107,0.2)] text-[#ff6b6b] hover:bg-[rgba(255,107,107,0.08)] transition-all">
                <Trash2 size={15} />
              </button>
            </div>
          </div>

          {lecture.status === 'processing' && (
            <div className="mt-4 p-3 rounded-xl bg-[rgba(155,93,229,0.08)] border border-[rgba(155,93,229,0.2)]">
              <div className="flex items-center gap-2 text-sm text-[#9b5de5]">
                <Loader2 size={14} className="animate-spin" />
                AI is processing your lecture… This may take a few minutes.
              </div>
            </div>
          )}
          {lecture.status === 'pending' && (
            <div className="mt-4 p-3 rounded-xl bg-[rgba(255,183,3,0.08)] border border-[rgba(255,183,3,0.2)]">
              <div className="flex items-center gap-2 text-sm text-[#ffb703]">
                <Loader2 size={14} className="animate-spin" /> Queued for processing…
              </div>
            </div>
          )}
          {lecture.status === 'failed' && (
            <div className="mt-4 p-3 rounded-xl bg-[rgba(255,107,107,0.08)] border border-[rgba(255,107,107,0.2)]">
              <p className="text-sm text-[#ff6b6b]">
                Processing failed: {lecture.error_message || 'Unknown error'}
              </p>
            </div>
          )}

          {/* Debug panel — shows raw lecture data to diagnose blank content */}
          {lecture.status === 'completed' && !hasSummary && (
            <div className="mt-4 p-4 rounded-xl bg-[rgba(255,183,3,0.06)] border border-[rgba(255,183,3,0.2)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-[#ffb703]">
                  <AlertTriangle size={14} />
                  Content is empty — AI may not have processed correctly.
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={handleRegenAll} disabled={regenerating}
                    className="text-xs px-3 py-1.5 rounded-lg bg-[rgba(0,245,212,0.1)] text-[#00f5d4] border border-[rgba(0,245,212,0.2)] hover:bg-[rgba(0,245,212,0.2)] transition-all flex items-center gap-1.5">
                    {regenerating ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                    Regenerate Now
                  </button>
                  <button onClick={() => setShowDebug(!showDebug)}
                    className="text-xs text-[#9395b8] hover:text-white flex items-center gap-1">
                    {showDebug ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    Debug
                  </button>
                </div>
              </div>
              {showDebug && (
                <div className="mt-3 p-3 rounded-lg bg-[rgba(0,0,0,0.3)] overflow-auto max-h-60">
                  <p className="text-[10px] text-[#9395b8] mb-2 font-mono">Raw lecture data from API:</p>
                  <pre className="text-[10px] text-[#6a6d99] font-mono whitespace-pre-wrap">
                    {JSON.stringify({
                      id: lecture.id,
                      status: lecture.status,
                      file_type: lecture.file_type,
                      has_transcript: !!lecture.transcript,
                      transcript_length: lecture.transcript?.length || 0,
                      short_summary: lecture.short_summary || 'NULL',
                      detailed_summary: lecture.detailed_summary ? lecture.detailed_summary.slice(0, 100) + '…' : 'NULL',
                      key_points_count: lecture.key_points?.length || 0,
                      topics_count: lecture.topics?.length || 0,
                      notes_keys: lecture.notes ? Object.keys(lecture.notes) : [],
                      knowledge_graph_count: lecture.knowledge_graph?.length || 0,
                      error_message: lecture.error_message || 'none',
                    }, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Tabs + Content */}
        {lecture.status === 'completed' && (
          <>
            <div className="flex gap-1 p-1 rounded-xl bg-[#1e1f3a] mb-6 overflow-x-auto">
              {tabs.map(({ key, icon, label }) => (
                <button key={key} onClick={() => setTab(key)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-500 transition-all whitespace-nowrap flex-shrink-0 ${
                    tab === key
                      ? 'bg-[rgba(0,245,212,0.1)] text-[#00f5d4] border border-[rgba(0,245,212,0.2)]'
                      : 'text-[#9395b8] hover:text-white'
                  }`}>
                  {icon} {label}
                </button>
              ))}
            </div>

            {/* ── Summary ── */}
            {tab === 'summary' && (
              <div className="space-y-4 page-enter">
                {!hasSummary ? (
                  <div className="glass rounded-2xl p-12 text-center">
                    <AlertTriangle size={32} className="text-[#ffb703] mx-auto mb-3" />
                    <h3 className="font-display text-base font-600 text-white mb-2">Summary not generated</h3>
                    <p className="text-sm text-[#9395b8] mb-6">
                      The AI did not generate a summary for this lecture.<br/>
                      This usually means the GROQ_API_KEY is missing or the transcript is empty.
                    </p>
                    <div className="flex gap-3 justify-center">
                      <button onClick={handleRegenAll} disabled={regenerating} className="btn-primary">
                        {regenerating ? <><Loader2 size={16} className="animate-spin" /> Regenerating…</> : <><RefreshCw size={16} /> Regenerate Summary</>}
                      </button>
                      <button onClick={() => setTab('transcript')} className="btn-secondary">
                        Check Transcript
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {lecture.short_summary && (
                      <div className="glass rounded-2xl p-6">
                        <h2 className="font-display text-sm font-600 text-[#00f5d4] uppercase tracking-wider mb-3">Quick Summary</h2>
                        <p className="text-sm text-[#9395b8] leading-relaxed">{lecture.short_summary}</p>
                      </div>
                    )}
                    {lecture.key_points?.length > 0 && (
                      <div className="glass rounded-2xl p-6">
                        <h2 className="font-display text-sm font-600 text-[#ffb703] uppercase tracking-wider mb-4">Key Points</h2>
                        <ul className="space-y-2">
                          {lecture.key_points.map((pt: string, i: number) => (
                            <li key={i} className="flex items-start gap-2.5 text-sm text-[#9395b8]">
                              <span className="w-5 h-5 rounded-md bg-[rgba(255,183,3,0.15)] text-[#ffb703] text-[10px] font-700 flex items-center justify-center flex-shrink-0 mt-0.5">
                                {i + 1}
                              </span>
                              {pt}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {lecture.detailed_summary && (
                      <div className="glass rounded-2xl p-6">
                        <h2 className="font-display text-sm font-600 text-[#9b5de5] uppercase tracking-wider mb-3">Detailed Summary</h2>
                        <div className="text-sm text-[#9395b8] leading-relaxed whitespace-pre-wrap">{lecture.detailed_summary}</div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* ── Transcript ── */}
            {tab === 'transcript' && (
              <div className="glass rounded-2xl p-6 page-enter">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-sm font-600 text-[#00f5d4] uppercase tracking-wider">Transcript</h2>
                  <span className="text-xs text-[#6a6d99]">
                    {lecture.transcript ? `${lecture.transcript.split(' ').length.toLocaleString()} words` : 'Empty'}
                  </span>
                </div>
                {hasTranscript ? (
                  <div className="text-sm text-[#9395b8] leading-relaxed whitespace-pre-wrap max-h-[500px] overflow-y-auto pr-2">
                    {lecture.transcript}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <FileText size={32} className="text-[#6a6d99] mx-auto mb-3" />
                    <p className="text-sm text-[#9395b8] mb-2">No transcript found</p>
                    <p className="text-xs text-[#6a6d99]">
                      For documents (PDF/DOCX), the extracted text appears here.<br />
                      For video/audio, Whisper transcription appears here.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* ── Notes ── */}
            {tab === 'notes' && (
              <div className="space-y-4 page-enter">
                {!hasNotes ? (
                  <div className="glass rounded-2xl p-12 text-center">
                    <BookOpen size={32} className="text-[#6a6d99] mx-auto mb-3" />
                    <p className="text-sm text-[#9395b8] mb-4">No notes generated yet</p>
                    <button onClick={async () => {
                      try {
                        const res = await lectureAPI.regenerateNotes(id)
                        setLecture((prev: any) => ({ ...prev, notes: res.data.notes }))
                        toast.success('Notes generated!')
                      } catch { toast.error('Failed to generate notes') }
                    }} className="btn-primary">
                      Generate Notes
                    </button>
                  </div>
                ) : (
                  <>
                    {lecture.notes.overview && (
                      <div className="glass rounded-2xl p-6">
                        <h2 className="font-display text-base font-700 text-white mb-2">{lecture.notes.title || lecture.title}</h2>
                        <p className="text-sm text-[#9395b8] leading-relaxed">{lecture.notes.overview}</p>
                      </div>
                    )}
                    {lecture.notes.definitions?.length > 0 && (
                      <div className="glass rounded-2xl p-6">
                        <h3 className="font-display text-sm font-600 text-[#00f5d4] uppercase tracking-wider mb-3">Definitions</h3>
                        <div className="space-y-3">
                          {lecture.notes.definitions.map((d: any, i: number) => (
                            <div key={i}>
                              <span className="text-sm font-600 text-white">{d.term}: </span>
                              <span className="text-sm text-[#9395b8]">{d.definition}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {lecture.notes.important_points?.length > 0 && (
                      <div className="glass rounded-2xl p-6">
                        <h3 className="font-display text-sm font-600 text-[#ffb703] uppercase tracking-wider mb-3">Important Points</h3>
                        <ul className="space-y-2">
                          {lecture.notes.important_points.map((p: string, i: number) => (
                            <li key={i} className="flex items-start gap-2 text-sm text-[#9395b8]">
                              <Lightbulb size={14} className="text-[#ffb703] mt-0.5 flex-shrink-0" /> {p}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {lecture.notes.examples?.length > 0 && (
                      <div className="glass rounded-2xl p-6">
                        <h3 className="font-display text-sm font-600 text-[#b5e550] uppercase tracking-wider mb-3">Examples</h3>
                        <ul className="space-y-2">
                          {lecture.notes.examples.map((ex: string, i: number) => (
                            <li key={i} className="text-sm text-[#9395b8] pl-3 border-l-2 border-[rgba(181,229,80,0.3)]">{ex}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* ── Topics ── */}
            {tab === 'topics' && (
              <div className="space-y-3 page-enter">
                {hasTopics ? (
                  lecture.topics.map((t: any, i: number) => (
                    <div key={i} className="glass rounded-2xl p-5">
                      <div className="flex items-start gap-3">
                        <span className="w-7 h-7 rounded-lg bg-[rgba(0,245,212,0.1)] text-[#00f5d4] text-xs font-700 flex items-center justify-center flex-shrink-0">
                          {t.topic_number || i + 1}
                        </span>
                        <div>
                          <h3 className="font-display text-sm font-600 text-white">{t.title}</h3>
                          {t.description && <p className="text-xs text-[#9395b8] mt-1">{t.description}</p>}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-[#9395b8] glass rounded-2xl p-8 text-center">No topics found</p>
                )}
              </div>
            )}

            {/* ── Timestamps ── */}
            {tab === 'timestamps' && (
              <div className="glass rounded-2xl p-6 page-enter">
                <h2 className="font-display text-sm font-600 text-[#00f5d4] uppercase tracking-wider mb-4">Video Timestamps</h2>
                {hasTimestamps ? (
                  <div className="space-y-2">
                    {lecture.timestamps.map((ts: any, i: number) => (
                      <div key={i} className="flex items-center gap-4 py-2.5 border-b border-[rgba(147,149,184,0.08)] last:border-0">
                        <span className="font-mono text-sm text-[#00f5d4] w-14 flex-shrink-0">{ts.time}</span>
                        <span className="text-sm text-[#9395b8]">{ts.topic}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[#6a6d99]">No timestamps (only generated for video/audio)</p>
                )}
              </div>
            )}

            {/* ── Quiz ── */}
            {tab === 'quiz' && (
              <div className="page-enter">
                {!quiz ? (
                  <div className="glass rounded-2xl p-12 text-center">
                    <HelpCircle size={36} className="text-[#9395b8] mx-auto mb-4" />
                    <h3 className="font-display text-base font-600 text-white mb-2">No quiz yet</h3>
                    <p className="text-sm text-[#9395b8] mb-6">Generate a 10-question MCQ quiz from this lecture</p>
                    <button onClick={handleGenerateQuiz} disabled={generatingQuiz} className="btn-primary disabled:opacity-50">
                      {generatingQuiz ? <><Loader2 size={16} className="animate-spin" /> Generating…</> : <><HelpCircle size={16} /> Generate Quiz</>}
                    </button>
                  </div>
                ) : quizSubmitted && quizResult ? (
                  <div className="space-y-4">
                    <div className="glass rounded-2xl p-8 text-center">
                      <div className={`text-5xl font-display font-800 mb-2 ${quizResult.percentage >= 70 ? 'text-[#00f5d4]' : quizResult.percentage >= 50 ? 'text-[#ffb703]' : 'text-[#ff6b6b]'}`}>
                        {quizResult.percentage}%
                      </div>
                      <p className="text-[#9395b8] mb-4">{quizResult.score} / {quizResult.total} correct</p>
                      <button onClick={() => { setQuizSubmitted(false); setQuizAnswers({}) }} className="btn-secondary">Retake Quiz</button>
                    </div>
                    {quizResult.feedback.map((f: any, i: number) => (
                      <div key={i} className={`glass rounded-2xl p-5 border ${f.is_correct ? 'border-[rgba(0,245,212,0.2)]' : 'border-[rgba(255,107,107,0.2)]'}`}>
                        <p className="text-sm font-600 text-white mb-2">{i + 1}. {f.question}</p>
                        <p className="text-xs text-[#9395b8]">
                          {f.is_correct ? '✅ Correct!' : `❌ Your answer: ${quiz.questions[i]?.options[f.user_answer]} · Correct: ${quiz.questions[i]?.options[f.correct_answer]}`}
                        </p>
                        {f.explanation && <p className="text-xs text-[#6a6d99] mt-1 italic">{f.explanation}</p>}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm text-[#9395b8]">{quiz.questions.length} questions</p>
                      <button onClick={handleGenerateQuiz} disabled={generatingQuiz}
                        className="text-xs text-[#9395b8] hover:text-[#00f5d4] transition-colors flex items-center gap-1">
                        {generatingQuiz ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />} Regenerate
                      </button>
                    </div>
                    {quiz.questions.map((q: any, qi: number) => (
                      <div key={qi} className="glass rounded-2xl p-6">
                        <p className="text-sm font-600 text-white mb-4">{qi + 1}. {q.question}</p>
                        <div className="space-y-2">
                          {q.options.map((opt: string, oi: number) => (
                            <button key={oi} onClick={() => setQuizAnswers({ ...quizAnswers, [qi]: oi })}
                              className={`w-full text-left px-4 py-3 rounded-xl text-sm transition-all border ${
                                quizAnswers[qi] === oi
                                  ? 'bg-[rgba(0,245,212,0.1)] text-[#00f5d4] border-[rgba(0,245,212,0.3)]'
                                  : 'border-[rgba(147,149,184,0.15)] text-[#9395b8] hover:text-white hover:border-[rgba(147,149,184,0.3)]'
                              }`}>
                              <span className="font-600 mr-2">{String.fromCharCode(65 + oi)}.</span> {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                    <button onClick={handleSubmitQuiz}
                      disabled={Object.keys(quizAnswers).length < quiz.questions.length}
                      className="btn-primary w-full justify-center py-3 disabled:opacity-50 disabled:cursor-not-allowed">
                      Submit Quiz ({Object.keys(quizAnswers).length}/{quiz.questions.length} answered)
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  )
}