import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { BrandMark } from '@/components/ui/BrandMark';

/**
 * Route guard, the web analog of apps/mobile's `Stack.Protected guard={...}`
 * pattern (app/_layout.tsx). This is UX convenience only, not the real
 * security boundary — a signed-out, non-admin, or inactive visitor is
 * redirected before a gated screen renders, but the actual enforcement is
 * server-side: Firestore rules independently deny every course/session write,
 * every unpublished-content read, and every progress read/write outside the
 * requesting user's own uid, regardless of what this component does.
 *
 * `allow="admin"` — Admin Web routes (unchanged behavior from Milestone 6):
 * requires the `admin` custom claim.
 * `allow="any-active"` — Milestone 7 Student Web routes: any authenticated,
 * active profile — admin or student. Admins are deliberately allowed here too
 * (Section 5/30 of the M7 spec: "Admin can optionally navigate to Student Web").
 *
 * AuthContext's onAuthStateChanged now signs out and clears `user` itself for
 * any inactive/missing profile (see context/AuthContext.tsx), so `user` being
 * truthy already implies active — the isActive re-check below is kept only as
 * harmless defense-in-depth against a future regression of that invariant.
 */
export function AuthGate({ allow }: { allow: 'admin' | 'any-active' }) {
  const { isLoading, user, isAdmin, signOut } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy">
        <BrandMark className="animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allow === 'admin' && !isAdmin) {
    // A signed-in, non-admin visitor hitting an admin URL belongs on their
    // own home, not bounced back to a login form they've already passed.
    return <Navigate to="/learn" replace />;
  }

  if (!user.isActive) {
    void signOut();
    return <Navigate to="/login" replace />;
  }

  // Milestone 9 — a student created with a temporary password (or a bulk
  // import) has mustChangePassword: true until they set their own. This
  // check runs before the Outlet renders, for every gated route (admin and
  // student alike), so there is no direct-URL path — /learn, /admin/courses,
  // anything — that bypasses it. Mirrors apps/mobile's identical
  // Stack.Protected guard in app/_layout.tsx.
  if (user.mustChangePassword) {
    return <Navigate to="/change-password" replace />;
  }

  return <Outlet />;
}
