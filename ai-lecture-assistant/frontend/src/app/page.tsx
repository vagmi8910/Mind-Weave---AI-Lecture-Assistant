'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuthStore } from '@/store/authStore'
import {
  Brain, Upload, MessageSquare, BarChart3, BookOpen,
  Zap, Globe, Shield, ArrowRight, Play, FileText, Mic
} from 'lucide-react'

const features = [
  { icon: Upload,       title: 'Multi-format Upload',    desc: 'Videos, audio, PDFs, DOCX, PPTX & YouTube links', color: 'cyan' },
  { icon: Mic,          title: 'Speech to Text',          desc: 'Whisper AI transcribes audio with timestamps',    color: 'violet' },
  { icon: Brain,        title: 'AI Summarization',        desc: 'Short, detailed summaries + key points',          color: 'amber' },
  { icon: MessageSquare,title: 'RAG Chatbot',             desc: 'Ask questions about your lectures instantly',     color: 'coral' },
  { icon: BookOpen,     title: 'Quiz Generator',          desc: 'Auto-generate MCQs from any lecture',            color: 'lime' },
  { icon: BarChart3,    title: 'Learning Analytics',      desc: 'Track progress with beautiful dashboards',        color: 'cyan' },
  { icon: Globe,        title: 'Multi-language',          desc: 'Summaries in English, Hindi, Kannada, Tamil',    color: 'violet' },
  { icon: Zap,          title: 'Knowledge Graph',         desc: 'Visualize concept relationships',                 color: 'amber' },
]

const colorMap: Record<string, string> = {
  cyan:   'bg-[rgba(0,245,212,0.08)] text-[#00f5d4] border-[rgba(0,245,212,0.2)]',
  violet: 'bg-[rgba(155,93,229,0.08)] text-[#9b5de5] border-[rgba(155,93,229,0.2)]',
  amber:  'bg-[rgba(255,183,3,0.08)] text-[#ffb703] border-[rgba(255,183,3,0.2)]',
  coral:  'bg-[rgba(255,107,107,0.08)] text-[#ff6b6b] border-[rgba(255,107,107,0.2)]',
  lime:   'bg-[rgba(181,229,80,0.08)] text-[#b5e550] border-[rgba(181,229,80,0.2)]',
}

export default function LandingPage() {
  const router = useRouter()
  const { isAuthenticated } = useAuthStore()

  useEffect(() => {
    if (isAuthenticated) router.push('/dashboard')
  }, [isAuthenticated, router])

  return (
    <div className="min-h-screen bg-[#080915] relative overflow-hidden">
      {/* Background grid */}
      <div className="fixed inset-0 bg-grid opacity-30 pointer-events-none" />

      {/* Ambient blobs */}
      <div className="fixed top-[-20%] right-[-10%] w-[600px] h-[600px] rounded-full opacity-10 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #00f5d4, transparent 70%)' }} />
      <div className="fixed bottom-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full opacity-8 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #9b5de5, transparent 70%)' }} />

      {/* Nav */}
      <nav className="relative z-10 flex items-center justify-between px-8 py-5 max-w-7xl mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #00f5d4, #9b5de5)' }}>
            <Brain size={16} className="text-[#080915]" />
          </div>
          <span className="font-display text-lg font-700 text-white">LectureAI</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/login" className="btn-secondary text-sm px-4 py-2">Sign In</Link>
          <Link href="/signup" className="btn-primary text-sm px-4 py-2">Get Started</Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative z-10 max-w-5xl mx-auto px-8 pt-24 pb-20 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass border mb-8 text-sm"
          style={{ borderColor: 'rgba(0,245,212,0.3)', color: '#00f5d4' }}>
          <Zap size={14} />
          <span>Powered by Groq LLM + Whisper AI</span>
        </div>

        <h1 className="font-display text-6xl md:text-7xl font-800 leading-[1.05] mb-6"
          style={{ letterSpacing: '-0.03em' }}>
          Learn smarter<br />
          <span className="gradient-text">not harder</span>
        </h1>

        <p className="text-lg text-[#9395b8] max-w-2xl mx-auto mb-10 leading-relaxed">
          Upload any lecture — video, audio, or document. Get instant transcripts, AI summaries,
          quizzes, and a chatbot that knows your content inside out.
        </p>

        <div className="flex items-center justify-center gap-4">
          <Link href="/signup" className="btn-primary text-base px-7 py-3">
            Start for free <ArrowRight size={16} />
          </Link>
          <Link href="/login"
            className="flex items-center gap-2 text-[#9395b8] hover:text-white transition-colors text-sm">
            <Play size={14} />
            Watch demo
          </Link>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-6 max-w-lg mx-auto mt-16">
          {[['19+', 'AI Features'], ['5x', 'Faster Learning'], ['4', 'Languages']].map(([val, label]) => (
            <div key={label} className="text-center">
              <div className="font-display text-3xl font-800 text-[#00f5d4]">{val}</div>
              <div className="text-xs text-[#6a6d99] mt-1">{label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Features grid */}
      <section className="relative z-10 max-w-7xl mx-auto px-8 py-16">
        <h2 className="font-display text-4xl font-700 text-center mb-3">
          Everything you need to <span className="gradient-text">master any lecture</span>
        </h2>
        <p className="text-center text-[#9395b8] mb-12">
          From upload to understanding in minutes, not hours.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {features.map((f) => {
            const Icon = f.icon
            const cls = colorMap[f.color]
            return (
              <div key={f.title}
                className="glass rounded-2xl p-5 hover:border-[rgba(0,245,212,0.2)] transition-all duration-300 group">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center border mb-4 ${cls}`}>
                  <Icon size={18} />
                </div>
                <h3 className="font-display font-600 text-sm text-white mb-1.5">{f.title}</h3>
                <p className="text-xs text-[#6a6d99] leading-relaxed">{f.desc}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 max-w-2xl mx-auto px-8 py-20 text-center">
        <div className="glass-bright rounded-3xl p-12">
          <Shield size={32} className="text-[#00f5d4] mx-auto mb-4" />
          <h2 className="font-display text-3xl font-700 mb-4">
            Ready to transform how you learn?
          </h2>
          <p className="text-[#9395b8] mb-8">
            Join students who are already learning 5x faster with AI-powered lecture analysis.
          </p>
          <Link href="/signup" className="btn-primary text-base px-8 py-3.5">
            Create free account <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-[rgba(147,149,184,0.1)] py-8 text-center text-sm text-[#6a6d99]">
        <p>© 2024 LectureAI. Built with FastAPI, Next.js & Groq.</p>
      </footer>
    </div>
  )
}
