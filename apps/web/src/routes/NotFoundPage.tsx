import { LinkButton } from '@/components/ui/LinkButton';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-4 text-center">
      <h1 className="text-2xl font-bold text-foreground">Page not found</h1>
      <p className="text-sm text-muted-foreground">The page you're looking for doesn't exist.</p>
      <LinkButton to="/admin/dashboard">Back to dashboard</LinkButton>
    </div>
  );
}
