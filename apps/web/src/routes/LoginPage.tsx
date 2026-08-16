import { FormEvent, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { requestPasswordReset } from '@workspace/shared';
import { useAuth } from '@/context/AuthContext';
import { auth } from '@/lib/firebase';
import { BrandMark } from '@/components/ui/BrandMark';
import { Button } from '@/components/ui/Button';
import { TextField, PasswordField } from '@/components/ui/Field';
import { Alert } from '@/components/ui/Alert';

export function LoginPage() {
  const { user, isAdmin, isLoading, signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Forgot-password is a separate flow from login — its own status state, so
  // a reset attempt never gets confused with (or clears) a login error, and
  // vice versa.
  const [resetStatus, setResetStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [isSendingReset, setIsSendingReset] = useState(false);

  // AuthContext only ever sets `user` for an active profile (see
  // context/AuthContext.tsx) — so a truthy `user` here already means "safe to
  // route somewhere," just not yet clear where. Admin claim decides that.
  if (!isLoading && user) {
    return <Navigate to={isAdmin ? '/admin/dashboard' : '/learn'} replace />;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setError(null);
    setResetStatus(null);
    setIsSubmitting(true);
    const result = await signIn(email, password);
    setIsSubmitting(false);
    if (!result.ok) setError(result.message);
  };

  const handleForgotPassword = async () => {
    if (isSendingReset) return; // prevent duplicate clicks while a request is in flight
    setError(null);
    setResetStatus(null);
    setIsSendingReset(true);
    const result = await requestPasswordReset(auth, email);
    setIsSendingReset(false);
    setResetStatus(result);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <BrandMark />
        </div>
        <div className="rounded-lg bg-card p-7 shadow-lg">
          {/* Milestone 7 — this one login page now serves both audiences (an
              admin lands on /admin/dashboard, everyone else on /learn — see
              the redirect above), so the copy can no longer say "Admin". */}
          <h1 className="text-lg font-bold text-foreground">Sign in</h1>
          <p className="mt-1 text-sm text-muted-foreground">Continue to your Learnly courses.</p>
          {/* noValidate: let our own submit handler + Firebase's auth/invalid-email
              response drive the error message (consistent with mobile, which has
              no native format gate), instead of the browser's native validation
              popup silently swallowing the submit before our code ever runs. */}
          <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-4">
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              data-testid="email-input"
              value={email}
              onChange={(e) => { setEmail(e.target.value); if (error) setError(null); if (resetStatus) setResetStatus(null); }}
              disabled={isSubmitting}
            />
            <PasswordField
              label="Password"
              autoComplete="current-password"
              data-testid="password-input"
              value={password}
              onChange={(e) => { setPassword(e.target.value); if (error) setError(null); }}
              disabled={isSubmitting}
            />
            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={isSendingReset}
              className="self-start text-xs font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSendingReset ? 'Sending reset link…' : 'Forgot password?'}
            </button>
            {error ? <Alert tone="error">{error}</Alert> : null}
            {resetStatus ? <Alert tone={resetStatus.ok ? 'success' : 'error'}>{resetStatus.message}</Alert> : null}
            <Button type="submit" isLoading={isSubmitting} data-testid="sign-in-button" className="mt-1 w-full">
              Sign in
            </Button>
          </form>
        </div>
        <p className="mt-6 text-center text-xs text-white/40">Powered by Codeboosters Tech</p>
      </div>
    </div>
  );
}
