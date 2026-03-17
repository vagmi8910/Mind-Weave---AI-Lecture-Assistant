'use client'
import { useEffect, useState } from 'react'
import AppShell from '@/components/layout/AppShell'
import { lectureAPI, plannerAPI } from '@/lib/api'
import toast from 'react-hot-toast'
import { Calendar, Clock, BookOpen, Loader2, CheckSquare, Zap, ChevronDown } from 'lucide-react'

export default function PlannerPage() {
  const [lectures, setLectures] = useState<any[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [days, setDays] = useState(7)
  const [hoursPerDay, setHoursPerDay] = useState(2)
  const [plan, setPlan] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    lectureAPI.list({ status: 'completed', limit: 50 }).then((r) =>
      setLectures(r.data.lectures || [])
    )
  }, [])

  const toggleLecture = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )

  const generate = async () => {
    if (!selected.length) return toast.error('Select at least one lecture')
    setLoading(true)
    try {
      const res = await plannerAPI.generate({
        lecture_ids: selected,
        days,
        hours_per_day: hoursPerDay,
      })
      setPlan(res.data)
    } catch {
      toast.error('Failed to generate plan')
    } finally {
      setLoading(false)
    }
  }

  const activityColors: Record<string, string> = {
    'Watch and take notes': '#00f5d4',
    'Review summary':       '#ffb703',
    'Take quiz':            '#9b5de5',
    'Read transcript':      '#b5e550',
    'Practice problems':    '#ff6b6b',
  }

  function taskColor(activity: string) {
    for (const [key, color] of Object.entries(activityColors)) {
      if (activity?.toLowerCase().includes(key.toLowerCase().split(' ')[0])) return color
    }
    return '#9395b8'
  }

  return (
    <AppShell>
      <div className="p-6 max-w-5xl mx-auto page-enter">
        <div className="mb-8">
          <h1 className="font-display text-2xl font-700 text-white mb-1">Study Planner</h1>
          <p className="text-sm text-[#9395b8]">Generate an AI-personalised weekly study schedule</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Config panel */}
          <div className="lg:col-span-1 space-y-5">
            {/* Days + hours */}
            <div className="glass rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-sm font-600 text-white">Schedule Settings</h2>

              <div>
                <label className="block text-xs text-[#9395b8] mb-2">
                  Duration — <span className="text-white font-600">{days} days</span>
                </label>
                <input type="range" min={3} max={30} value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                  className="w-full accent-[#00f5d4]" />
                <div className="flex justify-between text-[10px] text-[#6a6d99] mt-1">
                  <span>3 days</span><span>30 days</span>
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#9395b8] mb-2">
                  Hours per day — <span className="text-white font-600">{hoursPerDay}h</span>
                </label>
                <input type="range" min={0.5} max={8} step={0.5} value={hoursPerDay}
                  onChange={(e) => setHoursPerDay(Number(e.target.value))}
                  className="w-full accent-[#00f5d4]" />
                <div className="flex justify-between text-[10px] text-[#6a6d99] mt-1">
                  <span>30 min</span><span>8 hrs</span>
                </div>
              </div>
            </div>

            {/* Lecture selector */}
            <div className="glass rounded-2xl p-5">
              <h2 className="font-display text-sm font-600 text-white mb-3">
                Select Lectures
                {selected.length > 0 && (
                  <span className="ml-2 text-[10px] text-[#00f5d4] font-500 px-2 py-0.5 rounded-full bg-[rgba(0,245,212,0.1)]">
                    {selected.length} selected
                  </span>
                )}
              </h2>

              {lectures.length === 0 ? (
                <p className="text-xs text-[#6a6d99]">No completed lectures yet</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {lectures.map((l) => (
                    <button key={l.id} onClick={() => toggleLecture(l.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs transition-all flex items-center gap-2.5 ${
                        selected.includes(l.id)
                          ? 'bg-[rgba(0,245,212,0.08)] border-[rgba(0,245,212,0.25)] text-white'
                          : 'border-[rgba(147,149,184,0.1)] text-[#9395b8] hover:text-white hover:border-[rgba(147,149,184,0.25)]'
                      }`}>
                      <div className={`w-4 h-4 rounded flex items-center justify-center flex-shrink-0 border ${
                        selected.includes(l.id)
                          ? 'bg-[#00f5d4] border-[#00f5d4]'
                          : 'border-[rgba(147,149,184,0.3)]'
                      }`}>
                        {selected.includes(l.id) && (
                          <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                            <path d="M1.5 4L3 5.5L6.5 2" stroke="#080915" strokeWidth="1.5" strokeLinecap="round"/>
                          </svg>
                        )}
                      </div>
                      <span className="truncate">{l.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button onClick={generate} disabled={loading || !selected.length}
              className="btn-primary w-full justify-center py-3 disabled:opacity-50">
              {loading
                ? <><Loader2 size={16} className="animate-spin" /> Generating…</>
                : <><Calendar size={16} /> Generate Plan</>}
            </button>
          </div>

          {/* Plan output */}
          <div className="lg:col-span-2">
            {!plan ? (
              <div className="glass rounded-2xl p-16 text-center h-full flex flex-col items-center justify-center">
                <div className="w-16 h-16 rounded-2xl bg-[rgba(155,93,229,0.08)] flex items-center justify-center mb-4">
                  <Calendar size={28} className="text-[#9b5de5]" />
                </div>
                <h3 className="font-display text-base font-600 text-white mb-2">Your plan will appear here</h3>
                <p className="text-sm text-[#9395b8] max-w-xs">
                  Select lectures and click Generate Plan to get your personalised schedule.
                </p>
              </div>
            ) : (
              <div className="space-y-4 page-enter">
                {/* Summary stats */}
                <div className="glass rounded-2xl p-5 flex items-center gap-6">
                  <div className="text-center">
                    <p className="font-display text-2xl font-700 text-[#00f5d4]">{plan.days}</p>
                    <p className="text-xs text-[#9395b8]">Days</p>
                  </div>
                  <div className="w-px h-10 bg-[rgba(147,149,184,0.15)]" />
                  <div className="text-center">
                    <p className="font-display text-2xl font-700 text-[#ffb703]">{plan.total_content_hours}h</p>
                    <p className="text-xs text-[#9395b8]">Content</p>
                  </div>
                  <div className="w-px h-10 bg-[rgba(147,149,184,0.15)]" />
                  <div className="text-center">
                    <p className="font-display text-2xl font-700 text-[#9b5de5]">{plan.hours_per_day}h</p>
                    <p className="text-xs text-[#9395b8]">Per day</p>
                  </div>
                </div>

                {/* Recommendations */}
                {plan.recommendations?.length > 0 && (
                  <div className="glass rounded-2xl p-5">
                    <h3 className="font-display text-sm font-600 text-[#00f5d4] mb-3 flex items-center gap-2">
                      <Zap size={14} /> AI Recommendations
                    </h3>
                    <ul className="space-y-1.5">
                      {plan.recommendations.map((r: string, i: number) => (
                        <li key={i} className="text-xs text-[#9395b8] flex items-start gap-2">
                          <span className="text-[#00f5d4] mt-0.5">›</span> {r}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Daily schedule */}
                <div className="space-y-3">
                  {(plan.plan || []).map((day: any) => (
                    <div key={day.day} className="glass rounded-2xl p-5">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <h3 className="font-display text-sm font-600 text-white">
                            Day {day.day}
                            {day.date_label && day.date_label !== `Day ${day.day}` && (
                              <span className="text-[#9395b8] font-400 ml-2">— {day.date_label}</span>
                            )}
                          </h3>
                          {day.focus_topic && (
                            <p className="text-xs text-[#9b5de5] mt-0.5">{day.focus_topic}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-[#9395b8]">
                          <Clock size={11} />
                          {day.total_hours}h
                        </div>
                      </div>

                      <div className="space-y-2">
                        {(day.tasks || []).map((task: any, i: number) => {
                          const color = taskColor(task.activity)
                          return (
                            <div key={i} className="flex items-center gap-3 py-2 border-b border-[rgba(147,149,184,0.07)] last:border-0">
                              <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: color }} />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-500 text-white truncate">{task.lecture}</p>
                                <p className="text-[10px] text-[#9395b8]">{task.activity}</p>
                              </div>
                              {task.duration_minutes && (
                                <span className="text-[10px] text-[#6a6d99] flex-shrink-0">
                                  {task.duration_minutes}m
                                </span>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  )
}
