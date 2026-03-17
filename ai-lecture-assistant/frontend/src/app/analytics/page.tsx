'use client'
import { useEffect, useState } from 'react'
import AppShell from '@/components/layout/AppShell'
import { analyticsAPI, searchAPI } from '@/lib/api'
import { LectureCard } from '@/components/ui/LectureCard'
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts'
import { BookOpen, Clock, Brain, TrendingUp, Search, Loader2, X } from 'lucide-react'

const COLORS = ['#00f5d4', '#9b5de5', '#ffb703', '#ff6b6b', '#b5e550']

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div className="glass rounded-xl px-3 py-2 text-xs border border-[rgba(147,149,184,0.2)]">
      <p className="text-[#9395b8] mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.name} style={{ color: p.color || '#00f5d4' }}>
          {p.name}: <strong>{p.value}</strong>
        </p>
      ))}
    </div>
  )
}

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<any>(null)
  const [history, setHistory] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    Promise.all([analyticsAPI.get(), analyticsAPI.getHistory({ limit: 20 })]).then(([a, h]) => {
      setAnalytics(a.data)
      setHistory(h.data.lectures || [])
    }).finally(() => setLoading(false))
  }, [])

  const handleSearch = async () => {
    if (!searchQuery.trim()) return
    setSearching(true)
    try {
      const res = await searchAPI.search(searchQuery)
      setSearchResults(res.data.results || [])
    } catch { }
    finally { setSearching(false) }
  }

  const stats = analytics ? [
    { icon: BookOpen, label: 'Lectures', value: analytics.total_lectures, color: '#00f5d4' },
    { icon: Clock,    label: 'Hours',    value: `${analytics.total_hours}h`, color: '#ffb703' },
    { icon: Brain,    label: 'Quizzes',  value: analytics.quizzes_taken, color: '#9b5de5' },
    { icon: TrendingUp, label: 'Avg Score', value: `${analytics.avg_quiz_score}%`, color: '#b5e550' },
  ] : []

  const typeData = analytics
    ? Object.entries(analytics.file_type_breakdown || {}).map(([k, v]: any) => ({ name: k, value: v }))
    : []

  if (loading) return (
    <AppShell>
      <div className="flex items-center justify-center h-full">
        <div className="spinner" style={{ width: 32, height: 32, borderWidth: 3 }} />
      </div>
    </AppShell>
  )

  return (
    <AppShell>
      <div className="p-6 max-w-7xl mx-auto page-enter">
        <h1 className="font-display text-2xl font-700 text-white mb-2">Analytics</h1>
        <p className="text-sm text-[#9395b8] mb-8">Track your learning progress</p>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {stats.map(({ icon: Icon, label, value, color }) => (
            <div key={label} className="glass rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-[#9395b8]">{label}</span>
                <Icon size={16} style={{ color }} />
              </div>
              <p className="font-display text-2xl font-700 text-white">{value}</p>
            </div>
          ))}
        </div>

        {/* Charts row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Weekly lectures */}
          <div className="lg:col-span-2 glass rounded-2xl p-6">
            <h2 className="font-display text-sm font-600 text-white mb-5">Weekly Lectures</h2>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={analytics?.weekly_progress || []}>
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6a6d99' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#6a6d99' }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="lectures" fill="#00f5d4" radius={[4, 4, 0, 0]} fillOpacity={0.8} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* File type breakdown */}
          <div className="glass rounded-2xl p-6">
            <h2 className="font-display text-sm font-600 text-white mb-5">Content Types</h2>
            {typeData.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={150}>
                  <PieChart>
                    <Pie data={typeData} cx="50%" cy="50%" innerRadius={45} outerRadius={65}
                      dataKey="value" paddingAngle={3}>
                      {typeData.map((_: any, i: number) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-1.5 mt-2">
                  {typeData.map((d: any, i: number) => (
                    <div key={d.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                        <span className="text-[#9395b8] capitalize">{d.name}</span>
                      </div>
                      <span className="text-white font-500">{d.value}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-[#6a6d99] text-center py-8">No data yet</p>
            )}
          </div>
        </div>

        {/* Quiz performance */}
        {analytics?.quiz_history?.length > 0 && (
          <div className="glass rounded-2xl p-6 mb-8">
            <h2 className="font-display text-sm font-600 text-white mb-5">Quiz Performance</h2>
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={analytics.quiz_history}>
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6a6d99' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#6a6d99' }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Line type="monotone" dataKey="percentage" stroke="#9b5de5" strokeWidth={2}
                  dot={{ fill: '#9b5de5', r: 3 }} name="Score %" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Smart Search */}
        <div className="glass rounded-2xl p-6 mb-8">
          <h2 className="font-display text-sm font-600 text-white mb-4">Smart Search</h2>
          <div className="flex gap-3 mb-4">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6a6d99]" />
              <input className="input pl-10" placeholder='e.g. "Where was gradient descent discussed?"'
                value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()} />
            </div>
            <button onClick={handleSearch} disabled={searching} className="btn-primary px-5">
              {searching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
            </button>
            {searchResults.length > 0 && (
              <button onClick={() => setSearchResults([])} className="btn-secondary p-3"><X size={16} /></button>
            )}
          </div>
          {searchResults.length > 0 && (
            <div className="space-y-3">
              {searchResults.map((r: any, i: number) => (
                <div key={i} className="rounded-xl bg-[rgba(0,245,212,0.04)] border border-[rgba(0,245,212,0.1)] p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-600 text-[#00f5d4]">{r.lecture_title}</span>
                    <span className="text-[10px] text-[#6a6d99] capitalize">{r.file_type}</span>
                  </div>
                  <p className="text-xs text-[#9395b8] leading-relaxed">{r.snippet}</p>
                  {r.section && <p className="text-[10px] text-[#6a6d99] mt-1">Section: {r.section}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent lectures */}
        <div>
          <h2 className="font-display text-sm font-600 text-white mb-4">All Lectures</h2>
          {history.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {history.map((l: any) => <LectureCard key={l.id} lecture={l} />)}
            </div>
          ) : (
            <p className="text-sm text-[#9395b8] glass rounded-2xl p-8 text-center">No lectures yet</p>
          )}
        </div>
      </div>
    </AppShell>
  )
}
