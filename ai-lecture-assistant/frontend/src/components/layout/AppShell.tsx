'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/authStore'
import {
  Brain, LayoutDashboard, Upload, MessageSquare,
  BarChart3, Network, Calendar,
  LogOut, ChevronLeft, ChevronRight, User, Menu
} from 'lucide-react'

const navItems = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/upload', icon: Upload, label: 'Upload' },
  { href: '/chat', icon: MessageSquare, label: 'Chat' },
  { href: '/analytics', icon: BarChart3, label: 'Analytics' },
  { href: '/knowledge-graph', icon: Network, label: 'Knowledge Graph' },
  { href: '/planner', icon: Calendar, label: 'Study Planner' },
]

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, isAuthenticated, logout, _hasHydrated } = useAuthStore()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    // Only redirect AFTER Zustand has rehydrated from localStorage
    // Without this check, the store starts empty on refresh and immediately redirects
    if (_hasHydrated && !isAuthenticated) {
      router.push('/login')
    }
  }, [_hasHydrated, isAuthenticated, router])

  // Show nothing while hydrating — prevents flash of login page
  if (!_hasHydrated) {
    return (
      <div className="flex h-screen bg-[#080915] items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-3"
            style={{ background: 'linear-gradient(135deg, #00f5d4, #9b5de5)' }}>
            <Brain size={20} className="text-[#080915]" />
          </div>
          <div className="spinner mx-auto" style={{ width: 20, height: 20, borderWidth: 2 }} />
        </div>
      </div>
    )
  }

  if (!isAuthenticated) return null

  const handleLogout = () => {
    logout()
    router.push('/login')
  }

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className={`flex items-center gap-2.5 px-4 py-5 border-b border-[rgba(147,149,184,0.1)] ${collapsed ? 'justify-center' : ''}`}>
        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ background: 'linear-gradient(135deg, #00f5d4, #9b5de5)' }}>
          <Brain size={15} className="text-[#080915]" />
        </div>
        {!collapsed && (
          <span className="font-display text-base font-700 text-white">LectureAI</span>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(({ href, icon: Icon, label }) => {
          const active = pathname.startsWith(href)
          return (
            <Link key={href} href={href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-500 transition-all duration-200
                ${active
                  ? 'bg-[rgba(0,245,212,0.1)] text-[#00f5d4] border border-[rgba(0,245,212,0.2)]'
                  : 'text-[#9395b8] hover:text-white hover:bg-[rgba(255,255,255,0.04)]'
                }
                ${collapsed ? 'justify-center' : ''}
              `}>
              <Icon size={17} className="flex-shrink-0" />
              {!collapsed && <span>{label}</span>}
            </Link>
          )
        })}
      </nav>

      {/* User footer */}
      <div className="px-3 pb-4 border-t border-[rgba(147,149,184,0.1)] pt-3 space-y-1">
        <div className={`flex items-center gap-3 px-3 py-2.5 rounded-xl ${collapsed ? 'justify-center' : ''}`}>
          <div className="w-7 h-7 rounded-lg bg-[rgba(155,93,229,0.2)] flex items-center justify-center flex-shrink-0">
            <User size={13} className="text-[#9b5de5]" />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-600 text-white truncate">{user?.name}</p>
              <p className="text-[10px] text-[#6a6d99] truncate">{user?.email}</p>
            </div>
          )}
        </div>
        <button onClick={handleLogout}
          className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-[#9395b8] hover:text-[#ff6b6b] hover:bg-[rgba(255,107,107,0.08)] transition-all w-full ${collapsed ? 'justify-center' : ''}`}>
          <LogOut size={16} />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex h-screen bg-[#080915] overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className={`hidden md:flex flex-col flex-shrink-0 border-r border-[rgba(147,149,184,0.1)] bg-[#0d0e1f] transition-all duration-300 relative ${collapsed ? 'w-[64px]' : 'w-[220px]'}`}>
        <SidebarContent />
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="absolute -right-3 top-16 w-6 h-6 rounded-full bg-[#1e1f3a] border border-[rgba(147,149,184,0.2)] flex items-center justify-center text-[#9395b8] hover:text-white hover:border-[#00f5d4] transition-all z-10">
          {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
        </button>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-[220px] bg-[#0d0e1f] border-r border-[rgba(147,149,184,0.1)]">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile topbar */}
        <div className="md:hidden flex items-center justify-between px-4 py-3 border-b border-[rgba(147,149,184,0.1)]">
          <button onClick={() => setMobileOpen(true)} className="text-[#9395b8] hover:text-white">
            <Menu size={20} />
          </button>
          <span className="font-display text-sm font-700 text-white">LectureAI</span>
          <div className="w-5" />
        </div>
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  )
}