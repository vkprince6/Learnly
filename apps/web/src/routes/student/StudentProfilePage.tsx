import { useAuth } from '@/context/AuthContext';
import { useStudentProgress } from '@/features/student/hooks';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';

export function StudentProfilePage() {
  const { user } = useAuth();
  const { data: progress, isLoading, isError } = useStudentProgress();

  const coursesStarted = progress ? Object.keys(progress).length : 0;
  const sessionsCompleted = progress
    ? Object.values(progress).reduce((sum, entry) => sum + entry.completed.length, 0)
    : 0;

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6">
      <h1 className="text-2xl font-bold text-foreground">Profile</h1>

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-secondary text-lg font-bold text-secondary-foreground">
            {(user?.name?.[0] ?? user?.email?.[0] ?? '?').toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-foreground">{user?.name ?? 'Student'}</p>
            <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
          <span className="text-sm text-muted-foreground">Account status</span>
          <Badge tone={user?.isActive ? 'success' : 'destructive'}>{user?.isActive ? 'Active' : 'Inactive'}</Badge>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <p className="text-sm font-semibold text-foreground">Learning statistics</p>
        {isLoading ? (
          <Spinner className="py-6" />
        ) : isError ? (
          // A genuine query failure must never look identical to "no progress
          // yet" (0/0) — surfaced distinctly instead, matching every other
          // student page's loading/error/empty split.
          <div className="mt-3">
            <Alert tone="error">Unable to load your learning statistics. Please try again.</Alert>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-4">
            <div>
              <p className="text-2xl font-bold text-foreground">{coursesStarted}</p>
              <p className="text-xs text-muted-foreground">Courses started</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{sessionsCompleted}</p>
              <p className="text-xs text-muted-foreground">Sessions completed</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
