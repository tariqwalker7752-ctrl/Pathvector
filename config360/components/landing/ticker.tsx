/** Infinite horizontal ticker. Duplicates its children once so the loop joins seamlessly. */
export function Ticker({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative flex overflow-hidden ${className}`} aria-hidden>
      <div className="ticker gap-10 pr-10">
        {children}
        {children}
      </div>
    </div>
  );
}
