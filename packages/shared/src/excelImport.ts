import * as XLSX from 'xlsx';
import { isValidEmailFormat } from './authTypes';

// Milestone 9 — Excel bulk student import. Everything here is pure,
// dependency-free-of-the-DOM parsing/validation logic — no Firestore, no
// Firebase Auth, no network — so it's usable both from the browser (reading
// a File the admin picked) and from a plain Node test script, per the M9
// spec's own preference for unit-testing this without a browser.
//
// SECURITY: the workbook is treated as untrusted input throughout. XLSX.read
// with `{ cellFormula: false }` never evaluates formulas — every cell is read
// as its literal value only. Nothing here writes to Firestore or creates any
// account; this module only ever produces a validated, in-memory row list
// for the caller (the Students page) to preview before anything is written.

export const MAX_IMPORT_ROWS = 200;

const REQUIRED_COLUMNS = ['name', 'email'] as const;
const COLUMN_ALIASES: Record<string, 'name' | 'email' | 'phone'> = {
  name: 'name',
  'student name': 'name',
  'full name': 'name',
  email: 'email',
  'email address': 'email',
  phone: 'phone',
  'phone number': 'phone',
  mobile: 'phone',
};

export interface RawStudentRow {
  /** 1-indexed spreadsheet row number, matching what the admin sees in
   * Excel (header is row 1, so the first data row is row 2) — used only for
   * display in validation results, never as an identifier. */
  row: number;
  name: string;
  email: string;
  phone: string;
}

export type ParseResult =
  | { ok: true; rows: RawStudentRow[] }
  | { ok: false; error: string };

/** Reads an uploaded .xlsx file's first sheet into raw Name/Email/Phone rows.
 * Never throws — every failure mode (corrupt file, missing columns, too many
 * rows) returns a `{ ok: false, error }` result instead, so the caller can
 * always show a friendly message rather than an uncaught exception. */
export function parseStudentWorkbook(data: ArrayBuffer | Uint8Array): ParseResult {
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(data, { type: 'array', cellFormula: false, cellHTML: false });
  } catch {
    return { ok: false, error: 'Could not read this file. Make sure it is a valid .xlsx spreadsheet.' };
  }

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    return { ok: false, error: 'This spreadsheet has no sheets.' };
  }
  const sheet = workbook.Sheets[sheetName];

  // header: 1 -> array-of-arrays (raw rows), so we control header matching
  // ourselves (case-insensitive, alias-tolerant) instead of trusting
  // sheet_to_json's exact-key behavior.
  const raw = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false, defval: '' });
  if (raw.length === 0) {
    return { ok: true, rows: [] };
  }

  const headerRow = raw[0].map((cell) => String(cell ?? '').trim().toLowerCase());
  const columnIndex: Partial<Record<'name' | 'email' | 'phone', number>> = {};
  headerRow.forEach((header, index) => {
    const mapped = COLUMN_ALIASES[header];
    if (mapped && !(mapped in columnIndex)) columnIndex[mapped] = index;
  });

  const missing = REQUIRED_COLUMNS.filter((col) => !(col in columnIndex));
  if (missing.length > 0) {
    return {
      ok: false,
      error: `This file is missing required column(s): ${missing.join(', ')}. Download the template and try again.`,
    };
  }

  const dataRows = raw.slice(1);
  if (dataRows.length > MAX_IMPORT_ROWS) {
    return {
      ok: false,
      error: `This file has ${dataRows.length} rows. Please import up to ${MAX_IMPORT_ROWS} students at a time.`,
    };
  }

  const rows: RawStudentRow[] = dataRows.map((cells, i) => ({
    row: i + 2, // +1 for 0-index, +1 for the header row itself
    name: String(cells[columnIndex.name!] ?? '').trim(),
    email: String(cells[columnIndex.email!] ?? '').trim(),
    phone: columnIndex.phone !== undefined ? String(cells[columnIndex.phone] ?? '').trim() : '',
  }));

  return { ok: true, rows };
}

/** Lenient — "reasonable format" per the M9 spec, not a strict international
 * phone-number validator: digits/spaces/+/-/()  only, 7-15 digits total. */
export function isReasonablePhone(phone: string): boolean {
  const trimmed = phone.trim();
  if (!trimmed) return true; // optional field
  if (!/^[+\d][\d\s()-]*$/.test(trimmed)) return false;
  const digitCount = (trimmed.match(/\d/g) ?? []).length;
  return digitCount >= 7 && digitCount <= 15;
}

export type StudentRowStatus = 'valid' | 'invalid' | 'duplicate_in_file' | 'already_exists';

export interface ValidatedStudentRow {
  row: number;
  name: string;
  email: string;
  phone: string;
  /** Lowercased/trimmed — what actually gets written and compared, kept
   * alongside the as-typed `email` so the preview can show exactly what the
   * admin entered while import logic uses the normalized form. */
  normalizedEmail: string;
  status: StudentRowStatus;
  reason: string | null;
}

/** Validates every parsed row against itself (empty fields, email format,
 * duplicates within the same file) and against a caller-supplied set of
 * emails that already exist in Learnly (already-lowercased) — this function
 * never touches Firestore itself, keeping it framework-free and testable in
 * plain Node. */
export function validateStudentRows(rows: RawStudentRow[], existingEmails: ReadonlySet<string>): ValidatedStudentRow[] {
  const seenInFile = new Set<string>();

  return rows.map((row): ValidatedStudentRow => {
    const normalizedEmail = row.email.trim().toLowerCase();

    if (!row.name) {
      return { ...row, normalizedEmail, status: 'invalid', reason: 'Name is required.' };
    }
    if (!row.email) {
      return { ...row, normalizedEmail, status: 'invalid', reason: 'Email is required.' };
    }
    if (!isValidEmailFormat(row.email)) {
      return { ...row, normalizedEmail, status: 'invalid', reason: 'Invalid email address.' };
    }
    if (row.phone && !isReasonablePhone(row.phone)) {
      return { ...row, normalizedEmail, status: 'invalid', reason: 'Invalid phone number.' };
    }
    if (seenInFile.has(normalizedEmail)) {
      return { ...row, normalizedEmail, status: 'duplicate_in_file', reason: 'Duplicate email in this file.' };
    }
    if (existingEmails.has(normalizedEmail)) {
      return { ...row, normalizedEmail, status: 'already_exists', reason: 'Student already exists.' };
    }

    seenInFile.add(normalizedEmail);
    return { ...row, normalizedEmail, status: 'valid', reason: null };
  });
}

/** Produces the downloadable .xlsx template — the exact columns the parser
 * above recognizes, so a round-trip (download → fill in → re-upload) always
 * works. Returns raw bytes; the caller (web-only, needs the DOM's Blob/URL
 * APIs to trigger a download) wraps this into a Blob. */
export function buildStudentTemplateBytes(): Uint8Array {
  const sheet = XLSX.utils.aoa_to_sheet([
    ['Name', 'Email', 'Phone'],
    ['Jane Doe', 'jane.doe@example.com', '9876543210'],
  ]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Students');
  return XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as Uint8Array;
}
