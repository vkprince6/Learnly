type Tone = 'error' | 'success';

const toneClasses: Record<Tone, string> = {
  error: 'bg-destructive/10 text-destructive border-destructive/30',
  success: 'bg-success/10 text-success border-success/30',
};

export function Alert({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <div role="alert" className={`rounded-md border px-3.5 py-2.5 text-sm font-medium ${toneClasses[tone]}`}>
      {children}
    </div>
  );
}
