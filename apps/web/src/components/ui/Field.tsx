import { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes, useState } from 'react';

function FieldShell({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
      {error ? <span className="text-xs font-medium text-destructive">{error}</span> : null}
    </label>
  );
}

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export function TextField({ label, error, className = '', ...rest }: TextFieldProps) {
  return (
    <FieldShell label={label} error={error}>
      <input
        className={`h-11 rounded-md border border-input bg-white px-3.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 ${error ? 'border-destructive' : ''} ${className}`}
        {...rest}
      />
    </FieldShell>
  );
}

// Small, dependency-free eye / eye-off glyphs — no icon library is installed
// in apps/web (the existing UI uses plain Unicode characters elsewhere), and
// adding one just for a single show/hide toggle isn't worth the weight.
function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a20.3 20.3 0 0 1 5.06-5.94M9.9 4.24A10.4 10.4 0 0 1 12 4c7 0 11 8 11 8a20.3 20.3 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <path d="M1 1l22 22" />
    </svg>
  );
}

interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  error?: string;
}

/** Password input with a show/hide toggle — default hidden, never mutates the
 * value itself, and the toggle button is `tabIndex={-1}` so it doesn't
 * intercept normal Tab-order flow between form fields. */
export function PasswordField({ label, error, className = '', ...rest }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <FieldShell label={label} error={error}>
      <div className="relative">
        <input
          type={visible ? 'text' : 'password'}
          className={`h-11 w-full rounded-md border border-input bg-white px-3.5 pr-10 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 ${error ? 'border-destructive' : ''} ${className}`}
          {...rest}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground transition hover:text-foreground"
        >
          <EyeIcon open={visible} />
        </button>
      </div>
    </FieldShell>
  );
}

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
}

export function TextAreaField({ label, error, className = '', ...rest }: TextAreaProps) {
  return (
    <FieldShell label={label} error={error}>
      <textarea
        className={`rounded-md border border-input bg-white px-3.5 py-2.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 ${error ? 'border-destructive' : ''} ${className}`}
        {...rest}
      />
    </FieldShell>
  );
}
