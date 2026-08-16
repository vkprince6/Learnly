export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary text-primary-foreground font-bold">
        L
      </div>
      <span className="text-lg font-bold tracking-tight text-white">learnly</span>
    </div>
  );
}
