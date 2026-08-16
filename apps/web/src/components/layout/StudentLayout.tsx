import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { BrandMark } from '@/components/ui/BrandMark';

const NAV_ITEMS = [
  { to: '/learn', label: 'Home', icon: '⌂', end: true },
  { to: '/learn/courses', label: 'Courses', icon: '▤' },
  { to: '/learn/progress', label: 'My Progress', icon: '◔' },
  { to: '/learn/profile', label: 'Profile', icon: '◑' },
];

/**
 * Milestone 7 — Student Web's own layout, deliberately a separate component
 * from components/layout/AdminLayout.tsx rather than a shared "layout with a
 * mode prop": the two navigation structures, item sets, and audiences are
 * different enough that a shared component would need its own branching
 * anyway, and Admin Web must never risk a Student Web change bleeding into it.
 * The two intentionally share the same visual language (sidebar/drawer/header
 * shape, spacing, color tokens) by eye, not by shared code.
 */
function SidebarContent({ onNavigate, showAdminLink }: { onNavigate?: () => void; showAdminLink: boolean }) {
  return (
    <div className="flex h-full flex-col bg-navy">
      <div className="px-5 py-6">
        <BrandMark />
        <p className="mt-1 text-[11px] font-medium tracking-wide text-white/50">Powered by Codeboosters Tech</p>
      </div>
      <nav className="flex flex-1 flex-col gap-1 px-3">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition ${
                isActive ? 'bg-primary text-primary-foreground' : 'text-white/70 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <span aria-hidden className="text-base">{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>
      {showAdminLink ? (
        <div className="border-t border-white/10 px-3 py-3">
          <NavLink
            to="/admin/dashboard"
            onClick={onNavigate}
            className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            <span aria-hidden className="text-base">⚙</span>
            Back to Admin
          </NavLink>
        </div>
      ) : null}
    </div>
  );
}

export function StudentLayout() {
  const { user, isAdmin, signOut } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <SidebarContent showAdminLink={isAdmin} />
      </aside>

      {drawerOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy/40" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-64">
            <SidebarContent showAdminLink={isAdmin} onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-card px-5 py-3.5">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation"
            className="rounded-md p-2 text-foreground hover:bg-muted lg:hidden"
          >
            ☰
          </button>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-semibold text-foreground">{user?.name ?? 'Student'}</p>
              <p className="text-xs text-muted-foreground">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-md border border-border px-3 py-2 text-sm font-medium text-foreground transition hover:bg-muted"
            >
              Sign out
            </button>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 sm:px-5 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
