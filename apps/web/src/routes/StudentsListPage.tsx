import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { StudentProfile } from '@workspace/shared';
import { useStudents } from '@/features/students/hooks';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/LinkButton';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { EmptyState } from '@/components/ui/EmptyState';

type StatusFilter = 'all' | 'active' | 'inactive';

function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold text-foreground">{value}</p>
    </Card>
  );
}

function formatDate(ts: StudentProfile['createdAt'] | undefined): string {
  return ts ? ts.toDate().toLocaleDateString() : '—';
}

function StatusBadge({ isActive }: { isActive: boolean }) {
  return isActive ? <Badge tone="success">Active</Badge> : <Badge tone="destructive">Inactive</Badge>;
}

/** One row's worth of student info — used by both the desktop table and the
 * narrow-viewport card list below, so the two never drift out of sync. */
function StudentRow({ student }: { student: StudentProfile }) {
  return (
    <tr>
      <td className="px-4 py-3">
        <Link to={`/admin/students/${student.uid}`} className="font-medium text-foreground hover:text-primary">
          {student.name}
        </Link>
      </td>
      <td className="px-4 py-3 text-muted-foreground">{student.email}</td>
      <td className="px-4 py-3 text-muted-foreground">{student.phone || '—'}</td>
      <td className="px-4 py-3"><StatusBadge isActive={student.isActive} /></td>
      <td className="px-4 py-3 text-muted-foreground">{formatDate(student.createdAt)}</td>
      <td className="px-4 py-3 text-right">
        <Link
          to={`/admin/students/${student.uid}`}
          className="rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
        >
          View
        </Link>
      </td>
    </tr>
  );
}

function StudentCard({ student }: { student: StudentProfile }) {
  return (
    <Link to={`/admin/students/${student.uid}`}>
      <Card className="flex flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">{student.name}</p>
            <p className="truncate text-xs text-muted-foreground">{student.email}</p>
          </div>
          <StatusBadge isActive={student.isActive} />
        </div>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{student.phone || 'No phone'}</span>
          <span>Joined {formatDate(student.createdAt)}</span>
        </div>
      </Card>
    </Link>
  );
}

export function StudentsListPage() {
  const { data: students, isLoading, isError } = useStudents();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');

  const filtered = useMemo(() => {
    return (students ?? []).filter((student) => {
      if (status === 'active' && !student.isActive) return false;
      if (status === 'inactive' && student.isActive) return false;
      const haystack = `${student.name} ${student.email} ${student.phone ?? ''}`.toLowerCase();
      return haystack.includes(search.trim().toLowerCase());
    });
  }, [students, search, status]);

  const total = students?.length ?? 0;
  const activeCount = (students ?? []).filter((s) => s.isActive).length;
  const inactiveCount = total - activeCount;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Students</h1>
          <p className="text-sm text-muted-foreground">Manage student accounts and access.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <LinkButton to="/admin/students/import" variant="secondary">Import Excel</LinkButton>
          <LinkButton to="/admin/students/new">+ Add Student</LinkButton>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <StatTile label="Total students" value={total} />
        <StatTile label="Active" value={activeCount} />
        <StatTile label="Inactive" value={inactiveCount} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, email, or phone"
          aria-label="Search students"
          className="h-10 w-full max-w-xs rounded-md border border-input bg-white px-3.5 text-sm outline-none focus:border-primary"
        />
        <div className="flex gap-1.5">
          {(['all', 'active', 'inactive'] as StatusFilter[]).map((f) => (
            <button
              key={f}
              onClick={() => setStatus(f)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition ${
                status === f ? 'bg-navy text-white' : 'bg-secondary text-secondary-foreground'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <Spinner />
      ) : isError ? (
        // A genuine Firestore read failure must never look identical to "no
        // students match your search" — surfaced distinctly instead, same
        // convention as every other admin list page.
        <Alert tone="error">Unable to load students. Check your connection and try again.</Alert>
      ) : filtered.length === 0 ? (
        students && students.length > 0 ? (
          <EmptyState title="No students found" description="Try a different search or filter." />
        ) : (
          <EmptyState
            title="No students yet"
            description="Add students individually or import them from Excel."
            action={
              <div className="flex gap-2">
                <LinkButton to="/admin/students/new">Add Student</LinkButton>
                <LinkButton to="/admin/students/import" variant="secondary">Import Excel</LinkButton>
              </div>
            }
          />
        )
      ) : (
        <>
          {/* Narrow viewports: card list, never a squeezed unreadable table. */}
          <div className="flex flex-col gap-3 sm:hidden">
            {filtered.map((student) => (
              <StudentCard key={student.uid} student={student} />
            ))}
          </div>
          {/* sm and up: full table. */}
          <Card className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-border text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((student) => (
                  <StudentRow key={student.uid} student={student} />
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}
