import Image from 'next/image';
import Link from 'next/link';
import { PATHVECTOR_URL, asset } from '@/lib/site';
import { RULES } from '@/engine/rules';
import { loadScanData } from '@/components/landing/scan-data';
import { ScanTheater } from '@/components/landing/scan-theater';
import { CategoryReel } from '@/components/landing/category-reel';
import { Magnetic } from '@/components/landing/magnetic';
import { Ticker } from '@/components/landing/ticker';
import { SplitReveal } from '@/components/landing/split-reveal';
import { WorkbenchShot } from '@/components/landing/workbench-shot';
import type { RuleGroup } from '@/engine/model';

const PRIMARY_BTN = 'group sweep relative inline-flex h-14 items-center gap-3 rounded-full bg-cyan px-7 font-semibold text-on-cyan transition-[color] [--sweep-fill:var(--head)] hover:text-canvas focus-visible:text-canvas';
const GHOST_BTN = 'group sweep relative inline-flex h-14 items-center gap-3 rounded-full border px-7 font-semibold text-head transition-[color,border-color] [--sweep-fill:var(--surface)] hover:border-head';

const GROUPS: { key: RuleGroup; name: string; covers: string }[] = [
  { key: 'NET', name: 'Network operation', covers: 'trunks, VLANs, default routes, duplicate addresses, MTU' },
  { key: 'MGT', name: 'Management plane', covers: 'Telnet, SNMP, AAA, VTY access, passwords' },
  { key: 'ACC', name: 'Access layer', covers: 'port security, DHCP snooping, ARP inspection' },
  { key: 'CTL', name: 'Control plane', covers: 'routing authentication, policing, proxy ARP' },
  { key: 'INF', name: 'Infrastructure', covers: 'logging, time, backups, outdated images' },
];

const TRUST = ['Your file stays in your browser', 'AI brief is opt-in', 'No agents', 'No account', 'Cisco IOS today', 'Vendor-neutral by design', 'Static analysis only'];

function Arrow() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden>
      <path d="M3 9h12M10 4l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Actions({ primary = 'Analyze a file', secondary = 'Run this sample' }: { primary?: string; secondary?: string }) {
  return (
    <div className="flex flex-wrap gap-4">
      <Magnetic strength={0.2}>
        <Link href="/analyze" className={PRIMARY_BTN}>
          {primary} <Arrow />
        </Link>
      </Magnetic>
      <Magnetic strength={0.2}>
        <Link href="/analyze?sample=1" className={GHOST_BTN}>
          {secondary} <Arrow />
        </Link>
      </Magnetic>
    </div>
  );
}

export default function Landing() {
  const data = loadScanData();

  return (
    <main id="main" className="relative flex-1 overflow-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'PathVector VE (Virtual Edition)', description: 'Static analysis of Cisco IOS network configurations from Packet Tracer files.' }).replace(/</g, '\\u003c') }}
      />

      {/* HERO. Giant editorial type, one accent, trust ticker along the bottom. */}
      <section className="grain relative">
        <div className="page pt-20 pb-24 md:pt-28 md:pb-32">
          <div className="flex items-center justify-between gap-4 text-cyan">
            <p className="overline-label flex items-center gap-2">
              <span className="inline-block size-1.5 animate-pulse rounded-full bg-cyan" />
              Live scan · running on this device
            </p>
            <p className="overline-label hidden text-muted sm:block">Powered by the Config 360 engine</p>
          </div>

          <h1 className="mt-10 text-balance text-giant text-head">
            <SplitReveal>Watch your network</SplitReveal>{' '}
            <SplitReveal delay={0.1}>tell on itself.</SplitReveal>
          </h1>

          <div className="mt-10 grid grid-cols-1 items-end gap-8 md:grid-cols-[1.5fr_1fr]">
            <p className="max-w-[46ch] text-lede text-copy">
              Open a Packet Tracer file. VE reads each Cisco IOS device, sweeps {RULES.length} checks across it, and shows the lines behind every finding and the commands that fix them.
            </p>
            <div className="md:justify-self-end">
              <Actions />
            </div>
          </div>
        </div>

        {/* Trust ticker, bottom rail. */}
        <div className="border-y py-4">
          <Ticker>
            {TRUST.map((t) => (
              <span key={t} className="overline-label flex items-center gap-10 whitespace-nowrap text-muted">
                {t}
                <span aria-hidden className="size-1 rounded-full bg-cyan/50" />
              </span>
            ))}
          </Ticker>
        </div>
      </section>

      {/* THE THEATER. Full-width stage with the real scan. */}
      <section aria-labelledby="scan-title" className="relative">
        <div className="mx-auto w-full max-w-[1480px] px-6 pt-20 md:px-10">
          <div className="flex items-end justify-between gap-6 pb-10">
            <div>
              <p className="overline-label mb-4">01 · The scan</p>
              <h2 id="scan-title" className="text-giant text-head"><SplitReveal>The engine, exposed.</SplitReveal></h2>
            </div>
            <p className="hidden max-w-[32ch] text-copy md:block">
              The engine runs on this page, on a made-up network with faults put in on purpose. Every number, every line, every fix is its real output.
            </p>
          </div>
          <ScanTheater data={data} />

          {/* The posture indexes, rendered as display numerals. */}
          <div className="mt-16 grid grid-cols-2 border-y">
            {[
              { label: 'Health posture', value: data.health, hint: 'Across network operation, control plane, infrastructure.' },
              { label: 'Security posture', value: data.security, hint: 'Across management plane and access layer. Capped at 50 by one unresolved critical.' },
            ].map((stat) => (
              <div key={stat.label} className="group relative px-6 py-10 first:border-r md:px-10 md:py-14">
                <p className="overline-label">{stat.label}</p>
                <p className="mt-2 flex items-baseline gap-3">
                  <span className="text-ultra tabular-nums text-head">{stat.value}</span>
                  <span className="font-mono text-lg text-muted sm:text-2xl">/ 100</span>
                </p>
                <p className="mt-4 max-w-[36ch] text-sm text-muted">{stat.hint}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* THE NUMBER. A single moment of pure type on a faint grid. */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="rule-grid absolute inset-0 -z-10 opacity-60 [mask-image:radial-gradient(circle_at_30%_50%,black,transparent_70%)]" />
        <div className="page grid grid-cols-1 items-end gap-6 py-32 md:grid-cols-[auto_1fr] md:gap-20 md:py-48">
          <div className="relative">
            <p className="overline-label mb-6">02 · The reach</p>
            <p className="text-ultra tabular-nums text-head" aria-label={`${RULES.length} checks`}>{RULES.length}</p>
          </div>
          <div className="pb-6 md:pb-12">
            <p className="max-w-[28ch] text-h2 text-head">
              checks across routing, switching, management and access.
            </p>
            <p className="mt-4 max-w-[42ch] text-copy">
              Where one matches MITRE ATT&amp;CK or CISA/NSA hardening guidance, the finding says which. Nothing claims a reference it has not earned.
            </p>
          </div>
        </div>
      </section>

      {/* CATEGORY REEL. Each group with a real finding, as an editorial list. */}
      <section id="checks" className="scroll-mt-4 border-t">
        <div className="mx-auto w-full max-w-[1480px] px-6 py-24 md:px-10 md:py-32">
          <div className="mb-16 flex items-end justify-between gap-6">
            <h2 className="text-giant text-head"><SplitReveal>Five, picked at random.</SplitReveal></h2>
            <p className="hidden max-w-[32ch] text-copy md:block">One real finding from each of the five rule groups, drawn from the scan above. Every line is quoted from the actual config.</p>
          </div>
          <CategoryReel data={data} groups={GROUPS} />
        </div>
      </section>

      {/* THE WORKBENCH. Full-bleed reveal. */}
      <section className="relative overflow-hidden border-t">
        <div className="mx-auto w-full max-w-[1480px] px-6 pt-20 md:px-10 md:pt-28">
          <div className="mb-10 flex items-end justify-between gap-6">
            <div>
              <p className="overline-label mb-4">03 · The workbench</p>
              <h2 className="text-giant text-head"><SplitReveal>Opens with it solved.</SplitReveal></h2>
            </div>
            <p className="hidden max-w-[32ch] text-copy md:block">
              An overview, a map of the network, every finding ranked worst first, and the fix commands by its side. Click any node. Copy any line.
            </p>
          </div>
        </div>
        <figure className="relative mt-4">
          <div className="absolute inset-x-0 -top-10 -z-10 h-40 bg-gradient-to-b from-cyan/10 to-transparent blur-3xl" aria-hidden />
          <WorkbenchShot />
        </figure>
      </section>

      {/* THREE MOVES. Minimal, massive. */}
      <section id="how" className="scroll-mt-4 border-t">
        <div className="page py-28 md:py-36">
          <p className="overline-label mb-6">04 · The flow</p>
          <h2 className="text-giant text-head"><SplitReveal>Three moves.</SplitReveal></h2>
          <ol className="mt-16 divide-y">
            {[
              ['Open', 'A Packet Tracer .pkt or .pka, read in your browser. The file never leaves it.'],
              ['See', 'Posture indexes, a map with the problems marked, every finding ranked worst first, with the lines.'],
              ['Fix', 'Suggested commands by every finding. Copy one at a time, or the lot as one script.'],
            ].map(([title, text], i) => (
              <li key={title} className="group grid grid-cols-[auto_1fr] items-baseline gap-6 py-10 md:grid-cols-[auto_1fr_1fr] md:gap-12 md:py-14">
                <span className="font-mono text-h3 text-muted tabular-nums">0{i + 1}</span>
                <h3 className="text-giant text-head transition-colors group-hover:text-cyan">{title}.</h3>
                <p className="max-w-[46ch] text-copy md:pt-6">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="relative overflow-hidden border-t">
        <div aria-hidden className="rule-grid absolute inset-0 -z-10 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
        <div className="page py-32 text-center md:py-44">
          <p className="overline-label mb-6">Try it</p>
          <h2 className="mx-auto max-w-[16ch] text-giant text-head"><SplitReveal>Point it at a network.</SplitReveal></h2>
          <p className="mx-auto mt-6 max-w-[46ch] text-lede text-copy">The sample stays live. Open one of your own when you want to see the real thing.</p>
          <div className="mt-10 flex justify-center">
            <Actions />
          </div>
        </div>
      </section>

      <footer className="border-t">
        <div className="page flex flex-wrap items-center justify-between gap-6 py-10 text-xs text-muted">
          <a href={PATHVECTOR_URL} className="flex min-h-6 items-center gap-2 font-bold text-head underline-offset-4 hover:underline">
            <Image src={asset("/logo.png")} alt="" width={20} height={20} unoptimized />
            PathVector
          </a>
          <span className="flex gap-6">
            <a href="#checks" className="inline-flex min-h-6 items-center transition-colors hover:text-head">What it checks</a>
            <a href="#how" className="inline-flex min-h-6 items-center transition-colors hover:text-head">How it works</a>
            <Link href="/analyze" className="inline-flex min-h-6 items-center transition-colors hover:text-head">Analyze a file</Link>
          </span>
          <span>VE (Virtual Edition) · Config 360 engine</span>
        </div>
      </footer>
    </main>
  );
}
