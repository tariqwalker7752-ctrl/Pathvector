export function ScoreBar({ value, label }: { value: number; label: string }) {
  return (
    <div role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-track">
      <div className="h-full bg-accent-shape" style={{ width: `${value}%` }} />
    </div>
  );
}
