export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-bold tracking-tight ${className}`}>
      <span aria-hidden className="relative inline-block size-7 rounded-lg bg-brand-yellow">
        <span className="absolute bottom-1 end-1 size-2.5 rounded-full bg-brand-red" />
      </span>
      <span dir="ltr">DayDay</span>
    </span>
  );
}
