/**
 * Development-only, safe diagnostic logging for the sign-in flow. Added to
 * distinguish exactly which stage a login fails at — Firebase Auth itself,
 * a missing users/{uid} profile, an inactive account, or (web only) the
 * admin custom claim — without changing any authentication behavior or
 * security check. This module has NO side effects beyond console output,
 * and only when explicitly enabled by the caller.
 *
 * Never logs passwords, ID tokens, API keys, or any other credential —
 * callers must only pass the safe fields listed in AuthDiagnosticDetail's
 * usage sites (uid, projectId, error codes, booleans). uid is included only
 * because callers gate `enabled` on each platform's own dev-mode flag
 * (Expo's `__DEV__`, Vite's `import.meta.env.DEV`) — this module can't see
 * that itself, since it has no platform-specific bundler global, so the
 * decision of whether logging happens at all stays with each app.
 */
export type AuthDiagnosticStage =
  | 'AUTH_ATTEMPT'
  | 'AUTH_SUCCESS'
  | 'AUTH_FAILURE'
  | 'PROFILE_LOOKUP'
  | 'PROFILE_MISSING'
  | 'PROFILE_INACTIVE'
  | 'ADMIN_CLAIM_CHECK'
  | 'ADMIN_CLAIM_FAILURE';

type AuthDiagnosticDetail = Record<string, string | number | boolean | null | undefined>;

const WARN_STAGES: ReadonlySet<AuthDiagnosticStage> = new Set([
  'AUTH_FAILURE',
  'PROFILE_MISSING',
  'PROFILE_INACTIVE',
  'ADMIN_CLAIM_FAILURE',
]);

export function logAuthDiagnostic(enabled: boolean, stage: AuthDiagnosticStage, detail?: AuthDiagnosticDetail): void {
  if (!enabled) return;
  const log = WARN_STAGES.has(stage) ? console.warn : console.info;
  log(`[LearnlyAuth] ${stage}`, detail ?? {});
}
