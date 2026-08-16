import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  buildStudentTemplateBytes,
  parseStudentWorkbook,
  validateStudentRows,
  type ValidatedStudentRow,
} from '@workspace/shared';
import { importValidatedStudents, useStudents, type ImportRowResult } from '@/features/students/hooks';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';

type Stage = 'select' | 'preview' | 'importing' | 'results';

const STATUS_LABEL: Record<ValidatedStudentRow['status'], string> = {
  valid: 'Valid',
  invalid: 'Invalid',
  duplicate_in_file: 'Duplicate',
  already_exists: 'Already exists',
};
const STATUS_TONE: Record<ValidatedStudentRow['status'], 'success' | 'destructive' | 'muted'> = {
  valid: 'success',
  invalid: 'destructive',
  duplicate_in_file: 'destructive',
  already_exists: 'muted',
};

function downloadTemplate() {
  const bytes = buildStudentTemplateBytes();
  // TS's DOM lib types BlobPart against ArrayBuffer specifically, not the
  // broader ArrayBufferLike a Uint8Array's .buffer is typed as. The actual
  // runtime value is always a real ArrayBuffer here (xlsx's `type: 'array'`
  // write option never produces a SharedArrayBuffer) — a narrow, documented
  // cast, not a blanket `any`.
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'learnly-student-template.xlsx';
  link.click();
  URL.revokeObjectURL(url);
}

export function StudentImportPage() {
  const { data: existingStudents, refetch: refetchStudents } = useStudents();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [stage, setStage] = useState<Stage>('select');
  const [fileError, setFileError] = useState<string | null>(null);
  const [rows, setRows] = useState<ValidatedStudentRow[]>([]);
  const [progress, setProgress] = useState({ completed: 0, total: 0 });
  const [results, setResults] = useState<ImportRowResult[]>([]);

  const validRows = rows.filter((r) => r.status === 'valid');
  const invalidCount = rows.filter((r) => r.status === 'invalid').length;
  const duplicateInFileCount = rows.filter((r) => r.status === 'duplicate_in_file').length;
  const alreadyExistsCount = rows.filter((r) => r.status === 'already_exists').length;

  const handleFileSelected = async (file: File) => {
    setFileError(null);
    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.xlsx')) {
      setFileError('Please choose a .xlsx file exported from Excel or Google Sheets.');
      return;
    }
    const buffer = await file.arrayBuffer();
    const parsed = parseStudentWorkbook(buffer);
    if (!parsed.ok) {
      setFileError(parsed.error);
      return;
    }
    if (parsed.rows.length === 0) {
      setFileError('No data rows were found in this file. Add students below the header row and try again.');
      return;
    }
    // Re-fetch just before validating so "already exists" reflects the most
    // current student list, not a possibly-stale cached one.
    const { data: freshStudents } = await refetchStudents();
    const existingEmails = new Set((freshStudents ?? existingStudents ?? []).map((s) => s.email.toLowerCase()));
    setRows(validateStudentRows(parsed.rows, existingEmails));
    setStage('preview');
  };

  const handleConfirmImport = async () => {
    setStage('importing');
    setProgress({ completed: 0, total: validRows.length });
    const outcome = await importValidatedStudents(validRows, (completed, total) => setProgress({ completed, total }));
    setResults(outcome);
    setStage('results');
  };

  const reset = () => {
    setStage('select');
    setRows([]);
    setResults([]);
    setFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="flex flex-col gap-5">
      <Link to="/admin/students" className="text-sm font-semibold text-muted-foreground hover:text-primary">
        ← All students
      </Link>
      <div>
        <h1 className="text-2xl font-bold text-foreground">Import students</h1>
        <p className="text-sm text-muted-foreground">
          Upload an Excel file to create multiple student accounts at once. The file is read entirely in
          your browser — it is never uploaded anywhere.
        </p>
      </div>

      {stage === 'select' ? (
        <Card className="max-w-xl p-6">
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-sm font-medium text-foreground">1. Download the template</p>
              <p className="mt-1 text-xs text-muted-foreground">Columns: Name, Email, Phone (optional).</p>
              <Button type="button" variant="secondary" className="mt-2" onClick={downloadTemplate}>
                Download Template
              </Button>
            </div>
            <div className="border-t border-border pt-4">
              <p className="text-sm font-medium text-foreground">2. Choose your filled-in Excel file</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Up to 200 students per import. Nothing is created until you review and confirm.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx"
                aria-label="Choose Excel file"
                className="mt-2 block w-full text-sm text-foreground file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm file:font-semibold file:text-secondary-foreground"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileSelected(file);
                }}
              />
            </div>
            {fileError ? <Alert tone="error">{fileError}</Alert> : null}
          </div>
        </Card>
      ) : null}

      {stage === 'preview' ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-4"><p className="text-xs text-muted-foreground">Total rows</p><p className="mt-1 text-xl font-bold text-foreground">{rows.length}</p></Card>
            <Card className="p-4"><p className="text-xs text-muted-foreground">Valid</p><p className="mt-1 text-xl font-bold text-success">{validRows.length}</p></Card>
            <Card className="p-4"><p className="text-xs text-muted-foreground">Invalid</p><p className="mt-1 text-xl font-bold text-destructive">{invalidCount}</p></Card>
            <Card className="p-4"><p className="text-xs text-muted-foreground">Duplicates</p><p className="mt-1 text-xl font-bold text-destructive">{duplicateInFileCount + alreadyExistsCount}</p></Card>
          </div>

          <Card className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-border text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Row</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => (
                  <tr key={row.row}>
                    <td className="px-4 py-3 text-muted-foreground">{row.row}</td>
                    <td className="px-4 py-3 text-foreground">{row.name || '—'}</td>
                    <td className="px-4 py-3 text-muted-foreground">{row.email || '—'}</td>
                    <td className="px-4 py-3"><Badge tone={STATUS_TONE[row.status]}>{STATUS_LABEL[row.status]}</Badge></td>
                    <td className="px-4 py-3 text-muted-foreground">{row.reason ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={reset}>Choose a different file</Button>
            <Button onClick={handleConfirmImport} disabled={validRows.length === 0}>
              Import {validRows.length} Student{validRows.length === 1 ? '' : 's'}
            </Button>
          </div>
        </div>
      ) : null}

      {stage === 'importing' ? (
        <Card className="max-w-md p-6 text-center">
          <Spinner />
          <p className="text-sm font-medium text-foreground">
            Creating student {Math.min(progress.completed + 1, progress.total)} of {progress.total}…
          </p>
          <p className="mt-1 text-xs text-muted-foreground">This runs one account at a time — please keep this page open.</p>
        </Card>
      ) : null}

      {stage === 'results' ? (
        <div className="flex flex-col gap-4">
          {(() => {
            const successCount = results.filter((r) => r.outcome === 'success').length;
            const failedCount = results.length - successCount;
            return (
              <Card className="p-6">
                <h2 className="text-base font-semibold text-foreground">Import complete</h2>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div><p className="text-xs text-muted-foreground">Total rows</p><p className="text-lg font-bold text-foreground">{rows.length}</p></div>
                  <div><p className="text-xs text-muted-foreground">Successful</p><p className="text-lg font-bold text-success">{successCount}</p></div>
                  <div><p className="text-xs text-muted-foreground">Duplicates skipped</p><p className="text-lg font-bold text-foreground">{duplicateInFileCount + alreadyExistsCount}</p></div>
                  <div><p className="text-xs text-muted-foreground">Failed</p><p className="text-lg font-bold text-destructive">{failedCount}</p></div>
                </div>
              </Card>
            );
          })()}

          {results.some((r) => r.outcome === 'failed') ? (
            <Card className="overflow-x-auto">
              <table className="w-full min-w-[500px] text-left text-sm">
                <thead className="border-b border-border text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Row</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {results.filter((r) => r.outcome === 'failed').map((r) => (
                    <tr key={r.row}>
                      <td className="px-4 py-3 text-muted-foreground">{r.row}</td>
                      <td className="px-4 py-3 text-foreground">{r.email}</td>
                      <td className="px-4 py-3 text-destructive">{r.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={reset}>Import another file</Button>
            <Link to="/admin/students" className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90">
              Back to Students
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
