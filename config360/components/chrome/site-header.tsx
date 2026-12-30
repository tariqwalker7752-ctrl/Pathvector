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
        <Link href="/" className="group flex min-h-9 items-center gap-2.5 text-lede font-bold text-head">
          <span className="transition-transform duration-200 group-hover:-rotate-12"><Mark /></span>
          <span className="underline decoration-transparent underline-offset-4 transition-colors group-hover:decoration-accent-shape">PathVector</span>
          <span className="overline-label hidden sm:inline">Config 360</span>
        </Link>
        <nav className="flex items-center gap-4 sm:gap-6">
          <Link href="/#how" className="hidden py-2 text-copy underline decoration-transparent underline-offset-8 transition-colors hover:text-head hover:decoration-accent-shape md:inline">
            How it works
          </Link>
          <Link href="/#checks" className="hidden py-2 text-copy underline decoration-transparent underline-offset-8 transition-colors hover:text-head hover:decoration-accent-shape md:inline">
            What it checks
          </Link>
          <Link href="/analyze" className="py-2 text-copy underline decoration-transparent underline-offset-8 transition-colors hover:text-head hover:decoration-accent-shape">
            Analyze a file
          </Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
