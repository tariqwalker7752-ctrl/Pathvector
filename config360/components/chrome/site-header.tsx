import Link from "next/link";
import { ThemeToggle } from "./theme-toggle";

/** Header link with a 44px touch target and an underline that draws in on hover. */
function HeaderLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group relative hidden h-11 items-center px-1 text-copy transition-colors hover:text-head md:inline-flex">
      <span className="relative">
        {children}
        <span aria-hidden className="absolute inset-x-0 -bottom-1 h-px origin-left scale-x-0 bg-accent-shape transition-transform duration-300 group-hover:scale-x-100" />
      </span>
    </Link>
  );
}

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
          <HeaderLink href="/#how">How it works</HeaderLink>
          <HeaderLink href="/#checks">What it checks</HeaderLink>
          <HeaderLink href="/analyze">Analyze a file</HeaderLink>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
