import { Link, Outlet } from 'react-router-dom'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { FitUsLogo } from '@/components/common/FitUsLogo'
import { Badge } from '@/components/ui/badge'

export function AuthLayout() {
  return (
    <div className="min-h-screen bg-canvas text-primary hero-aurora flex flex-col">
      <header className="flex h-16 items-center justify-between px-4 sm:px-8 border-b border-border-subtle">
        <Link to="/" className="focus:outline-none">
          <FitUsLogo />
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-4 flex justify-center">
            <Badge variant="purple" className="gap-1.5 py-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              UI Preview Only — Auth Backend Connects in Phase 3
            </Badge>
          </div>
          <Outlet />
        </div>
      </main>

      <footer className="py-5 text-center text-[11px] text-muted">
        FitUs • Your Fitness. Your Journey. • Phase 2 Frontend Experience
      </footer>
    </div>
  )
}
