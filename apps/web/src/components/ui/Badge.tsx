type Tone = 'success' | 'muted' | 'destructive' | 'accent';

const toneClasses: Record<Tone, string> = {
  success: 'bg-success/15 text-success',
  muted: 'bg-muted text-muted-foreground',
  destructive: 'bg-destructive/15 text-destructive',
  accent: 'bg-accent text-accent-foreground',
};

export function Badge({ tone = 'muted', children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${toneClasses[tone]}`}>
      {children}
    </span>
  );
}
