'use client'
import { useEffect, useState, useRef } from 'react'
import { useSearchParams } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import { lectureAPI } from '@/lib/api'
import { ChevronDown, Network, RefreshCw, Loader2, ArrowRight, Search, X, GitBranch, List } from 'lucide-react'

const COLORS = [
  '#00f5d4', '#9b5de5', '#ffb703', '#ff6b6b',
  '#b5e550', '#00c9f5', '#f5a623', '#e040fb',
  '#69f0ae', '#ff6090', '#40c4ff', '#ffd740'
]

// ── Build adjacency map ───────────────────────────────────────────────────────
function buildAdjacency(rels: any[]) {
  const map = new Map<string, { outgoing: any[]; incoming: any[] }>()
  for (const r of rels) {
    const s = r.source?.trim()
    const t = r.target?.trim()
    if (!s || !t || s === t) continue
    if (!map.has(s)) map.set(s, { outgoing: [], incoming: [] })
    if (!map.has(t)) map.set(t, { outgoing: [], incoming: [] })
    map.get(s)!.outgoing.push({ node: t, relation: r.relation || 'relates to' })
    map.get(t)!.incoming.push({ node: s, relation: r.relation || 'relates to' })
  }
  return map
}

// ── Node card in mind-map ─────────────────────────────────────────────────────
function ConceptCard({
  label, color, isCenter, isSelected, connections, onClick
}: {
  label: string; color: string; isCenter?: boolean; isSelected?: boolean
  connections: number; onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="group relative flex flex-col items-center gap-1 transition-all duration-200"
      style={{ minWidth: isCenter ? 120 : 100 }}
    >
      <div
        className="rounded-2xl px-4 py-3 text-center transition-all duration-200 border-2"
        style={{
          background: isSelected || isCenter
            ? color
            : `${color}18`,
          borderColor: isSelected || isCenter ? color : `${color}40`,
          color: isSelected || isCenter ? '#080915' : color,
          boxShadow: isSelected || isCenter ? `0 0 24px ${color}50` : 'none',
          transform: isSelected ? 'scale(1.08)' : 'scale(1)',
          minWidth: isCenter ? 130 : 100,
        }}
      >
        <span
          className="font-600 leading-tight block"
          style={{
            fontSize: isCenter ? 14 : 12,
            fontFamily: 'Syne, sans-serif',
          }}
        >
          {label}
        </span>
      </div>
      {connections > 0 && (
        <span
          className="text-[9px] font-600 px-1.5 py-0.5 rounded-full"
          style={{
            background: `${color}20`,
            color: color,
            border: `1px solid ${color}30`,
          }}
        >
          {connections} link{connections !== 1 ? 's' : ''}
        </span>
      )}
    </button>
  )
}

// ── Relationship row in table ─────────────────────────────────────────────────
function RelRow({ rel, color, onClickSrc, onClickTgt }: any) {
  return (
    <div className="flex items-center gap-3 py-2.5 border-b border-[rgba(147,149,184,0.06)] group">
      <button
        onClick={onClickSrc}
        className="text-xs font-600 truncate max-w-[130px] hover:underline transition-all text-left"
        style={{ color }}
      >
        {rel.source}
      </button>
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <div className="h-px w-6 bg-[rgba(147,149,184,0.3)]" />
        <span className="text-[10px] italic text-[#9b5de5] max-w-[100px] truncate">{rel.relation}</span>
        <ArrowRight size={10} className="text-[#9395b8]" />
      </div>
      <button
        onClick={onClickTgt}
        className="text-xs font-600 truncate max-w-[130px] hover:underline transition-all text-right ml-auto"
        style={{ color: '#00f5d4' }}
      >
        {rel.target}
      </button>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function KnowledgeGraphPage() {
  const searchParams = useSearchParams()
  const [lectures, setLectures] = useState<any[]>([])
  const [selectedLecture, setSelectedLecture] = useState(searchParams.get('lecture') || '')
  const [rawRels, setRawRels] = useState<any[]>([])
  const [adjMap, setAdjMap] = useState<Map<string, any>>(new Map())
  const [allConcepts, setAllConcepts] = useState<string[]>([])
  const [colorMap, setColorMap] = useState<Map<string, string>>(new Map())
  const [loading, setLoading] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [lectureTitle, setLectureTitle] = useState('')
  const [selectedConcept, setSelectedConcept] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [view, setView] = useState<'mindmap' | 'table'>('mindmap')

  useEffect(() => {
    lectureAPI.list({ status: 'completed', limit: 50 }).then(r => {
      const lects = r.data.lectures || []
      setLectures(lects)
      if (!selectedLecture && lects.length > 0) setSelectedLecture(lects[0].id)
    })
  }, [])

  useEffect(() => {
    if (!selectedLecture) return
    setLoading(true)
    setSelectedConcept(null)
    lectureAPI.get(selectedLecture).then(r => {
      setLectureTitle(r.data.title || '')
      load(r.data.knowledge_graph || [])
    }).finally(() => setLoading(false))
  }, [selectedLecture])

  const load = (kg: any[]) => {
    setRawRels(kg)
    const adj = buildAdjacency(kg)
    setAdjMap(adj)
    const concepts = Array.from(adj.keys())
    setAllConcepts(concepts)
    const cm = new Map<string, string>()
    concepts.forEach((c, i) => cm.set(c, COLORS[i % COLORS.length]))
    setColorMap(cm)
    // Auto-select most-connected node
    if (concepts.length > 0) {
      const sorted = concepts.sort((a, b) =>
        (adj.get(b)!.outgoing.length + adj.get(b)!.incoming.length) -
        (adj.get(a)!.outgoing.length + adj.get(a)!.incoming.length)
      )
      setSelectedConcept(sorted[0])
    }
  }

  const handleRegenerate = async () => {
    if (!selectedLecture) return
    setRegenerating(true)
    try {
      const res = await lectureAPI.regenerateKnowledgeGraph(selectedLecture)
      load(res.data.knowledge_graph || [])
    } finally { setRegenerating(false) }
  }

  const currentInfo = selectedConcept ? adjMap.get(selectedConcept) : null
  const filteredRels = rawRels.filter(r =>
    !search ||
    r.source?.toLowerCase().includes(search.toLowerCase()) ||
    r.target?.toLowerCase().includes(search.toLowerCase()) ||
    r.relation?.toLowerCase().includes(search.toLowerCase())
  )

  const filteredConcepts = allConcepts.filter(c =>
    !search || c.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <AppShell>
      <div className="flex flex-col h-full">

        {/* Header */}
        <div className="px-6 py-4 border-b border-[rgba(147,149,184,0.1)] flex items-center justify-between gap-4 flex-wrap flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[rgba(155,93,229,0.1)] flex items-center justify-center">
              <Network size={16} className="text-[#9b5de5]" />
            </div>
            <div>
              <h1 className="font-display text-base font-700 text-white">Knowledge Graph</h1>
              {lectureTitle && <p className="text-xs text-[#9395b8] truncate max-w-[200px]">{lectureTitle}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* View toggle */}
            <div className="flex gap-1 p-1 rounded-lg bg-[#1e1f3a]">
              {[
                { key: 'mindmap', icon: GitBranch, label: 'Mind Map' },
                { key: 'table', icon: List, label: 'Table' },
              ].map(({ key, icon: Icon, label }) => (
                <button key={key} onClick={() => setView(key as any)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-500 transition-all ${view === key
                    ? 'bg-[rgba(0,245,212,0.1)] text-[#00f5d4] border border-[rgba(0,245,212,0.2)]'
                    : 'text-[#9395b8] hover:text-white'
                    }`}>
                  <Icon size={12} /> {label}
                </button>
              ))}
            </div>

            <div className="relative">
              <select value={selectedLecture} onChange={e => setSelectedLecture(e.target.value)}
                className="input text-xs py-2 pr-8 appearance-none cursor-pointer max-w-[200px]">
                <option value="">— Select Lecture —</option>
                {lectures.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}
              </select>
              <ChevronDown size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6a6d99] pointer-events-none" />
            </div>

            <button onClick={handleRegenerate} disabled={!selectedLecture || regenerating}
              className="btn-secondary p-2.5 disabled:opacity-50">
              {regenerating ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            </button>
          </div>
        </div>

        {/* Stats */}
        {allConcepts.length > 0 && (
          <div className="px-6 py-2 border-b border-[rgba(147,149,184,0.06)] flex items-center gap-5 text-xs flex-shrink-0">
            <span className="text-[#9395b8]"><strong className="text-[#00f5d4]">{allConcepts.length}</strong> concepts</span>
            <span className="text-[#9395b8]"><strong className="text-[#9b5de5]">{rawRels.length}</strong> relationships</span>
            <div className="ml-auto relative">
              <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6a6d99]" />
              <input
                value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search concepts…"
                className="input text-xs py-1.5 pl-7 pr-7 w-44"
              />
              {search && (
                <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6a6d99] hover:text-white">
                  <X size={11} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Body */}
        {loading ? (
          <div className="flex items-center justify-center flex-1">
            <div className="text-center">
              <div className="spinner mx-auto mb-3" style={{ width: 32, height: 32, borderWidth: 3 }} />
              <p className="text-sm text-[#9395b8]">Building knowledge graph…</p>
            </div>
          </div>
        ) : !selectedLecture ? (
          <div className="flex items-center justify-center flex-1">
            <div className="text-center">
              <Network size={48} className="text-[#6a6d99] mx-auto mb-4" />
              <p className="text-[#9395b8]">Select a lecture to explore its knowledge graph</p>
            </div>
          </div>
        ) : allConcepts.length === 0 ? (
          <div className="flex items-center justify-center flex-1">
            <div className="text-center">
              <Network size={48} className="text-[#6a6d99] mx-auto mb-4" />
              <p className="text-[#9395b8] mb-4">No knowledge graph yet</p>
              <button onClick={handleRegenerate} className="btn-primary">Generate Knowledge Graph</button>
            </div>
          </div>
        ) : view === 'mindmap' ? (

          /* ── MIND MAP VIEW ────────────────────────────────────────────── */
          <div className="flex flex-1 overflow-hidden">

            {/* Left: concept list */}
            <div className="w-56 border-r border-[rgba(147,149,184,0.1)] bg-[#0d0e1f] flex flex-col overflow-hidden flex-shrink-0">
              <div className="px-4 py-3 border-b border-[rgba(147,149,184,0.08)]">
                <p className="text-xs font-600 text-[#9395b8] uppercase tracking-wider">All Concepts</p>
              </div>
              <div className="flex-1 overflow-y-auto py-2">
                {filteredConcepts.map(c => {
                  const color = colorMap.get(c) || '#9395b8'
                  const info = adjMap.get(c)
                  const total = (info?.outgoing.length || 0) + (info?.incoming.length || 0)
                  return (
                    <button key={c} onClick={() => setSelectedConcept(c)}
                      className={`w-full text-left px-4 py-2.5 flex items-center gap-2.5 transition-all text-xs ${selectedConcept === c
                        ? 'bg-[rgba(255,255,255,0.06)]'
                        : 'hover:bg-[rgba(255,255,255,0.03)]'
                        }`}>
                      <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: color }} />
                      <span className={`truncate font-500 ${selectedConcept === c ? 'text-white' : 'text-[#9395b8]'}`}>
                        {c}
                      </span>
                      <span className="ml-auto text-[10px] text-[#6a6d99] flex-shrink-0">{total}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Right: mind map canvas */}
            <div className="flex-1 overflow-auto p-8">
              {selectedConcept && currentInfo ? (
                <div className="min-h-full flex flex-col items-center">

                  {/* Title */}
                  <p className="text-xs text-[#9395b8] mb-8 uppercase tracking-widest">
                    Click any concept to explore it
                  </p>

                  {/* Incoming concepts */}
                  {currentInfo.incoming.length > 0 && (
                    <div className="mb-6">
                      <p className="text-[10px] text-[#9395b8] uppercase tracking-wider text-center mb-4">
                        ← what leads to this
                      </p>
                      <div className="flex flex-wrap justify-center gap-3 max-w-2xl">
                        {currentInfo.incoming.map((rel: any, i: number) => {
                          const color = colorMap.get(rel.node) || '#9395b8'
                          const info = adjMap.get(rel.node)
                          const total = (info?.outgoing.length || 0) + (info?.incoming.length || 0)
                          return (
                            <div key={i} className="flex flex-col items-center gap-1.5">
                              <ConceptCard
                                label={rel.node} color={color}
                                connections={total}
                                isSelected={selectedConcept === rel.node}
                                onClick={() => setSelectedConcept(rel.node)}
                              />
                              <div className="flex flex-col items-center gap-0.5">
                                <span className="text-[9px] italic text-[#9b5de5]">{rel.relation}</span>
                                <div className="w-px h-5 bg-[rgba(147,149,184,0.3)]" />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* Centre node */}
                  <div className="relative flex flex-col items-center mb-6">
                    {currentInfo.incoming.length > 0 && (
                      <div className="w-px h-6 bg-[rgba(147,149,184,0.3)] mb-2" />
                    )}
                    <ConceptCard
                      label={selectedConcept}
                      color={colorMap.get(selectedConcept) || '#00f5d4'}
                      connections={(currentInfo.outgoing.length + currentInfo.incoming.length)}
                      isCenter
                      onClick={() => { }}
                    />
                    {currentInfo.outgoing.length > 0 && (
                      <div className="w-px h-6 bg-[rgba(147,149,184,0.3)] mt-2" />
                    )}
                  </div>

                  {/* Outgoing */}
                  {currentInfo.outgoing.length > 0 && (
                    <div>
                      <div className="flex flex-wrap justify-center gap-3 max-w-3xl">
                        {currentInfo.outgoing.map((rel: any, i: number) => {
                          const color = colorMap.get(rel.node) || '#9395b8'
                          const info = adjMap.get(rel.node)
                          const total = (info?.outgoing.length || 0) + (info?.incoming.length || 0)
                          return (
                            <div key={i} className="flex flex-col items-center gap-1.5">
                              <div className="flex flex-col items-center gap-0.5">
                                <div className="w-px h-5 bg-[rgba(147,149,184,0.3)]" />
                                <span className="text-[9px] italic text-[#9b5de5]">{rel.relation}</span>
                              </div>
                              <ConceptCard
                                label={rel.node} color={color}
                                connections={total}
                                isSelected={selectedConcept === rel.node}
                                onClick={() => setSelectedConcept(rel.node)}
                              />
                            </div>
                          )
                        })}
                      </div>
                      <p className="text-[10px] text-[#9395b8] uppercase tracking-wider text-center mt-4">
                        what this leads to →
                      </p>
                    </div>
                  )}

                  {/* Empty state */}
                  {currentInfo.incoming.length === 0 && currentInfo.outgoing.length === 0 && (
                    <p className="text-sm text-[#9395b8] mt-4">No relationships found for this concept.</p>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-center h-full">
                  <p className="text-[#9395b8] text-sm">Select a concept from the left panel</p>
                </div>
              )}
            </div>
          </div>

        ) : (

          /* ── TABLE VIEW ───────────────────────────────────────────────── */
          <div className="flex-1 overflow-y-auto px-6 py-4">
            <div className="max-w-3xl mx-auto">
              <div className="glass rounded-2xl overflow-hidden">
                {/* Table header */}
                <div className="grid grid-cols-3 px-4 py-3 border-b border-[rgba(147,149,184,0.1)] bg-[rgba(255,255,255,0.02)]">
                  <span className="text-xs font-600 text-[#9395b8] uppercase tracking-wider">Source</span>
                  <span className="text-xs font-600 text-[#9395b8] uppercase tracking-wider text-center">Relationship</span>
                  <span className="text-xs font-600 text-[#9395b8] uppercase tracking-wider text-right">Target</span>
                </div>
                {/* Rows */}
                <div className="divide-y divide-[rgba(147,149,184,0.06)]">
                  {filteredRels.map((r: any, i: number) => (
                    <div key={i} className="grid grid-cols-3 px-4 py-3 hover:bg-[rgba(255,255,255,0.02)] transition-all group">
                      <button
                        onClick={() => { setSelectedConcept(r.source?.trim()); setView('mindmap') }}
                        className="text-xs font-600 text-left truncate hover:underline"
                        style={{ color: colorMap.get(r.source?.trim()) || '#9395b8' }}
                      >
                        {r.source}
                      </button>
                      <div className="flex items-center justify-center gap-1">
                        <div className="h-px w-4 bg-[rgba(147,149,184,0.3)]" />
                        <span className="text-[10px] italic text-[#9b5de5] text-center truncate max-w-[100px]">{r.relation}</span>
                        <ArrowRight size={9} className="text-[#9395b8] flex-shrink-0" />
                      </div>
                      <button
                        onClick={() => { setSelectedConcept(r.target?.trim()); setView('mindmap') }}
                        className="text-xs font-600 text-right truncate hover:underline text-[#00f5d4]"
                      >
                        {r.target}
                      </button>
                    </div>
                  ))}
                </div>
                {filteredRels.length === 0 && (
                  <div className="py-12 text-center text-sm text-[#9395b8]">No results for "{search}"</div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  )
}