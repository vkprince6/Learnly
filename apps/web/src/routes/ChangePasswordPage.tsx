import { FormEvent, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { BrandMark } from '@/components/ui/BrandMark';
import { Button } from '@/components/ui/Button';
import { PasswordField } from '@/components/ui/Field';
import { Alert } from '@/components/ui/Alert';

const MIN_PASSWORD_LENGTH = 6;

/**
 * Milestone 9 — Web's forced password-change screen, the companion this app
 * was missing (apps/mobile has had the equivalent app/change-password.tsx
 * since Milestone 3). Reached only via AuthGate's own redirect when
 * `user.mustChangePassword` is true — see components/AuthGate.tsx — which
 * runs before EVERY gated route renders, admin or student, so there is no
 * direct-URL path that skips this screen. This page also has its own guard
 * below for the reverse case (a signed-in user whose password does NOT need
 * changing landing here directly), so it never gets stuck showing a stale
 * form.
 */
export function ChangePasswordPage() {
  const { isLoading, user, isAdmin, changePassword } = useAuth();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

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
  // Reached with a stale link, or already changed in this same render pass —
  // route to the same place LoginPage would have sent them.
  if (!user.mustChangePassword && !done) {
    return <Navigate to={isAdmin ? '/admin/dashboard' : '/learn'} replace />;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setError(null);
    setIsSaving(true);
    const result = await changePassword(newPassword);
    setIsSaving(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    // changePassword() already persisted mustChangePassword: false and
    // refreshed the in-memory user — `done` covers the one render where
    // `user.mustChangePassword` hasn't visually settled to false yet before
    // this component unmounts via the redirect below.
    setDone(true);
  };

  if (done) {
    return <Navigate to={isAdmin ? '/admin/dashboard' : '/learn'} replace />;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <BrandMark />
        </div>
        <div className="rounded-lg bg-card p-7 shadow-lg">
          <h1 className="text-lg font-bold text-foreground">Set a new password</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            You need to change your temporary password before continuing.
          </p>
          <form onSubmit={handleSubmit} noValidate autoComplete="off" className="mt-6 flex flex-col gap-4">
            <PasswordField
              label="New password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => { setNewPassword(e.target.value); if (error) setError(null); }}
              disabled={isSaving}
            />
            <PasswordField
              label="Confirm new password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => { setConfirmPassword(e.target.value); if (error) setError(null); }}
              disabled={isSaving}
            />
            {error ? <Alert tone="error">{error}</Alert> : null}
            <Button type="submit" isLoading={isSaving} className="mt-1 w-full">
              Save and continue
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
