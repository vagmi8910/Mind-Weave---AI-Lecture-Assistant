'use client'
import './globals.css'
import { Toaster } from 'react-hot-toast'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <title>AI Lecture Assistant</title>
        <meta name="description" content="AI-powered learning platform" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#1e1f3a',
              color: '#f0f0f4',
              border: '1px solid rgba(147,149,184,0.15)',
              borderRadius: '12px',
              fontSize: '14px',
            },
            success: { iconTheme: { primary: '#00f5d4', secondary: '#1e1f3a' } },
            error: { iconTheme: { primary: '#ff6b6b', secondary: '#1e1f3a' } },
          }}
        />
        {children}
      </body>
    </html>
  )
}
