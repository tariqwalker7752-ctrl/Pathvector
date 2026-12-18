import { Logomark } from '../icons/Logomark';

export function Footer() {
  return (
    <footer className="relative border-t border-border-subtle">
      <div className="mx-auto max-w-7xl px-6 py-16 md:px-10">
        <div className="flex flex-col gap-12 md:flex-row md:justify-between">
          <div className="max-w-xs">
            <div className="flex items-center gap-2">
              <Logomark size={22} />
              <span className="font-display text-sm font-semibold text-text-bright">PathVector</span>
            </div>
            <p className="mt-3 font-mono text-xs leading-relaxed text-text-faint">
              A live digital twin for networks that can’t afford surprises.
            </p>
          </div>
        </div>
        <p className="mt-12 font-mono text-[11px] text-text-faint">© 2026 PathVector, Inc. All rights reserved.</p>
      </div>
    </footer>
  );
}
