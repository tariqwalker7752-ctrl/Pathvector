import Image from "next/image";
import Link from "next/link";
import { PATHVECTOR_URL, asset } from "@/lib/site";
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

export function SiteHeader() {
  return (
    <header data-site-header className="border-b print:hidden">
      <div className="page flex h-16 items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3 text-lede font-bold text-head">
          <a href={PATHVECTOR_URL} className="group flex h-11 items-center gap-2" aria-label="PathVector home">
            <Image src={asset("/logo.png")} alt="" width={28} height={28} unoptimized className="transition-transform duration-200 group-hover:-translate-y-0.5" />
            <span className="underline decoration-transparent underline-offset-4 transition-colors group-hover:decoration-accent-shape">PathVector</span>
          </a>
          <span aria-hidden className="h-5 w-px bg-edge" />
          <Link href="/" className="flex h-11 items-center gap-2 whitespace-nowrap">
            <span className="text-cyan light:text-head">VE</span>
            <span className="overline-label hidden sm:inline">Virtual Edition</span>
          </Link>
        </div>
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
