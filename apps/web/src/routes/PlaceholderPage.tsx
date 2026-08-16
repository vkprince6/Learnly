import { EmptyState } from '@/components/ui/EmptyState';

/** Students and Progress are explicitly out of scope for Milestone 6 (they
 * land in Milestone 9's student-management work) — this placeholder keeps the
 * nav item and route live without pretending the feature exists yet. */
export function PlaceholderPage({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold text-foreground">{title}</h1>
      <EmptyState title="Coming soon" description={description} />
    </div>
  );
}
