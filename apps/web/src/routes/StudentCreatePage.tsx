import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isValidEmailFormat } from '@workspace/shared';
import { useStudents, useCreateStudent } from '@/features/students/hooks';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TextField, PasswordField } from '@/components/ui/Field';
import { Alert } from '@/components/ui/Alert';

const MIN_PASSWORD_LENGTH = 6;

export function StudentCreatePage() {
  const navigate = useNavigate();
  const createStudent = useCreateStudent();
  // Loaded once to do a fast, friendly pre-check for an obviously-duplicate
  // email before ever hitting the network — the REAL, authoritative
  // duplicate check is still Firebase Auth's own auth/email-already-in-use
  // error from the create call itself (see useCreateStudent), since a
  // client-side list can always be stale.
  const { data: existingStudents } = useStudents();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      setError('Name is required.');
      return;
    }
    if (!isValidEmailFormat(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Temporary password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    const alreadyExists = (existingStudents ?? []).some((s) => s.email.toLowerCase() === trimmedEmail);
    if (alreadyExists) {
      setError('A student with this email already exists.');
      return;
    }

    setError(null);
    try {
      await createStudent.mutateAsync({ name: trimmedName, email: trimmedEmail, phone: phone.trim() || undefined, password });
      navigate('/admin/students');
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/email-already-in-use') {
        setError('A student with this email already exists.');
      } else if (code === 'auth/weak-password') {
        setError('Choose a stronger temporary password.');
      } else if (code === 'auth/invalid-email') {
        setError('Enter a valid email address.');
      } else {
        setError((err as { message?: string })?.message ?? 'Unable to create this student. Please try again.');
      }
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Add student</h1>
        <p className="text-sm text-muted-foreground">
          The student signs in with the email and temporary password below, and must set their own
          password on first login.
        </p>
      </div>
      <Card className="max-w-lg p-6">
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} disabled={createStudent.isPending} />
          <TextField
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={createStudent.isPending}
          />
          <TextField
            label="Phone (optional)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            disabled={createStudent.isPending}
          />
          <PasswordField
            label="Temporary password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={createStudent.isPending}
          />
          {error ? <Alert tone="error">{error}</Alert> : null}
          <Button type="submit" isLoading={createStudent.isPending} className="self-start">
            Create student
          </Button>
        </form>
      </Card>
    </div>
  );
}
