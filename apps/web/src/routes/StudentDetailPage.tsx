import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSetStudentActive, useStudent, useUpdateStudent } from '@/features/students/hooks';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

function formatDate(ts: { toDate: () => Date } | undefined): string {
  return ts ? ts.toDate().toLocaleString() : '—';
}

export function StudentDetailPage() {
  const { uid = '' } = useParams();
  const { data: student, isLoading, isError } = useStudent(uid);
  const updateStudent = useUpdateStudent(uid);
  const setActive = useSetStudentActive(uid);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  useEffect(() => {
    if (student && !hydrated) {
      setName(student.name);
      setPhone(student.phone ?? '');
      setHydrated(true);
    }
  }, [student, hydrated]);

  if (isLoading) return <Spinner />;

  // A genuine query failure must never look identical to "this student
  // doesn't exist" — surfaced distinctly, same convention as every other
  // admin detail page in this app.
  if (isError) return <Alert tone="error">Unable to load this student. Please try again.</Alert>;
  if (!student) return <Alert tone="error">Student not found.</Alert>;

  const handleSave = async () => {
    if (!name.trim()) {
      setSaveError('Name is required.');
      return;
    }
    setSaveError(null);
    setSaveSuccess(false);
    try {
      await updateStudent.mutateAsync({ name: name.trim(), phone: phone.trim() });
      setSaveSuccess(true);
    } catch (error) {
      setSaveError((error as { message?: string })?.message ?? 'Unable to update student. Please try again.');
    }
  };

  const handleToggleActive = async () => {
    setSaveError(null);
    try {
      await setActive.mutateAsync(!student.isActive);
      setConfirmDeactivate(false);
    } catch (error) {
      setSaveError((error as { message?: string })?.message ?? 'Unable to update student. Please try again.');
      setConfirmDeactivate(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <Link to="/admin/students" className="text-sm font-semibold text-muted-foreground hover:text-primary">
        ← All students
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-foreground">{student.name}</h1>
            {student.isActive ? <Badge tone="success">Active</Badge> : <Badge tone="destructive">Inactive</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">{student.email}</p>
        </div>
        <Button
          variant={student.isActive ? 'destructive' : 'secondary'}
          onClick={() => (student.isActive ? setConfirmDeactivate(true) : handleToggleActive())}
          isLoading={setActive.isPending}
        >
          {student.isActive ? 'Deactivate student' : 'Activate student'}
        </Button>
      </div>

      {saveError ? <Alert tone="error">{saveError}</Alert> : null}
      {saveSuccess ? <Alert tone="success">Student updated successfully.</Alert> : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="mb-4 text-base font-semibold text-foreground">Edit profile</h2>
          <div className="flex flex-col gap-4">
            <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} disabled={updateStudent.isPending} />
            <TextField label="Phone (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={updateStudent.isPending} />
            {/* Email is Authentication-managed — changing it here would only
                touch Firestore, silently desyncing it from the real Firebase
                Auth account's actual sign-in email. Not implemented in M9,
                per the approved scope; shown read-only instead of a fake
                editable field. */}
            <TextField label="Email (authentication-managed)" value={student.email} disabled readOnly className="opacity-60" />
            <Button onClick={handleSave} isLoading={updateStudent.isPending} className="self-start">
              Save changes
            </Button>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="mb-4 text-base font-semibold text-foreground">Account details</h2>
          <dl className="flex flex-col gap-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Role</dt>
              <dd className="font-medium text-foreground">Student</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Status</dt>
              <dd className="font-medium text-foreground">{student.isActive ? 'Active' : 'Inactive'}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Password change required</dt>
              <dd className="font-medium text-foreground">{student.mustChangePassword ? 'Yes' : 'No'}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Created</dt>
              <dd className="font-medium text-foreground">{formatDate(student.createdAt)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Last updated</dt>
              <dd className="font-medium text-foreground">{formatDate(student.updatedAt)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Last login</dt>
              <dd className="font-medium text-foreground">{student.lastLoginAt ? formatDate(student.lastLoginAt) : 'Never signed in'}</dd>
            </div>
          </dl>
          {/* Explicit, deliberate absence: no "View password" / "Reset
              password value" / stored-password display of any kind exists
              anywhere in this app — Learnly never has the student's password
              to show. */}
        </Card>
      </div>

      {confirmDeactivate ? (
        <ConfirmDialog
          title="Deactivate this student?"
          description="Deactivated students cannot access Learnly until reactivated."
          confirmLabel="Deactivate"
          destructive
          isLoading={setActive.isPending}
          onCancel={() => setConfirmDeactivate(false)}
          onConfirm={handleToggleActive}
        />
      ) : null}
    </div>
  );
}
