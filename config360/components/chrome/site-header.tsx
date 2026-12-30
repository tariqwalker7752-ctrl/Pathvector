import Link from "next/link";
import { ThemeToggle } from "./theme-toggle";

function Mark() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden className="text-accent-shape">
      <path d="M10 1L19 18H1L10 1Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M10 7l4.5 8.5h-9L10 7Z" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

export function SiteHeader() {
  return (
    <header data-site-header className="border-b print:hidden">
      <div className="page flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 text-lede font-bold text-head">
          <Mark />
          PathVector
          <span className="overline-label hidden sm:inline">Config 360</span>
        </Link>
        <nav className="flex items-center gap-4 sm:gap-6">
          <Link href="/analyze" className="text-copy transition-colors hover:text-head">
            Analyze a file
          </Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
