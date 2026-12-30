import Image from 'next/image';
import Link from 'next/link';
import { RULES } from '@/engine/rules';
import { loadScanData } from '@/components/landing/scan-data';
import { ScanTheater } from '@/components/landing/scan-theater';
import { CategoryReel } from '@/components/landing/category-reel';
import type { RuleGroup } from '@/engine/model';

const PRIMARY = 'sweep inline-flex h-12 items-center rounded-md bg-cyan px-6 font-semibold text-on-cyan transition-[color,transform] [--sweep-fill:var(--head)] hover:text-canvas focus-visible:text-canvas active:translate-y-px';
const GHOST = 'sweep inline-flex h-12 items-center rounded-md border px-6 font-semibold text-head transition-[color,border-color,transform] [--sweep-fill:var(--surface)] hover:border-accent-shape active:translate-y-px';

const GROUPS: { key: RuleGroup; name: string; covers: string }[] = [
  { key: 'NET', name: 'Network operation', covers: 'trunks, VLANs, default routes, duplicate addresses, MTU' },
  { key: 'MGT', name: 'Management plane', covers: 'Telnet, SNMP, AAA, VTY access, passwords' },
  { key: 'ACC', name: 'Access layer', covers: 'port security, DHCP snooping, ARP inspection' },
  { key: 'CTL', name: 'Control plane', covers: 'routing authentication, policing, proxy ARP' },
  { key: 'INF', name: 'Infrastructure', covers: 'logging, time, backups, outdated images' },
];

function Actions() {
  return (
    <div className="flex flex-wrap gap-3">
      <Link href="/analyze" className={PRIMARY}>Analyze a file</Link>
      <Link href="/analyze?sample=1" className={GHOST}>Run this sample</Link>
    </div>
  );
}

export default function Landing() {
  const data = loadScanData();
  return (
    <main id="main" className="flex-1">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Config 360 by PathVector', description: 'Static analysis of Cisco IOS network configurations from Packet Tracer files.' }).replace(/</g, '\\u003c') }}
      />

      {/* THEATER HERO: the page is the product in miniature. */}
      <section className="page pt-10 pb-16 lg:pt-14">
        <p className="overline-label mb-4 flex items-center gap-2 text-cyan">
          <span className="inline-block size-1.5 animate-pulse rounded-full bg-cyan" />
          Live scan · running on your device
        </p>
        <h1 className="max-w-[18ch] text-h1 text-head sm:text-display">
          Watch your network tell on itself.
        </h1>
        <p className="mt-5 max-w-[56ch] text-lede">
          Open a Packet Tracer file. Config 360 reads each Cisco IOS device, sweeps {RULES.length} checks across it, and shows you the lines behind every finding and the commands that fix them. Below is the sample network, analyzed in real time by the same engine.
        </p>
        <div className="mt-8">
          <Actions />
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs font-medium text-muted">
          <li>Runs in your browser</li>
          <li>No agents, no account</li>
          <li>Vendor-neutral by design, Cisco IOS today</li>
        </ul>

        <div className="mt-10">
          <ScanTheater data={data} />
        </div>
      </section>

      {/* The concept carried through: each category is a real finding from the engine. */}
      <section id="checks" className="border-t scroll-mt-4">
        <div className="page py-16">
          <h2 className="text-h1 text-head">{RULES.length} checks. Here are five live ones.</h2>
          <p className="mt-2 max-w-[60ch]">One real finding from each group, drawn from the sample network above. Every line is quoted from the actual config.</p>
          <div className="mt-10">
            <CategoryReel data={data} groups={GROUPS} />
          </div>
          <p className="mt-6 text-xs text-muted">Where a check matches MITRE ATT&CK or CISA/NSA hardening guidance, the finding says which. Config 360 analyzes static configuration only, it does not watch live traffic.</p>
        </div>
      </section>

      {/* The full workbench, framed as "the room this scan opens into". */}
      <section className="border-t">
        <div className="page py-16">
          <h2 className="text-h1 text-head">The workbench opens with it already solved.</h2>
          <p className="mt-2 max-w-[60ch]">You land on an overview, click any node to see its findings, filter by severity, and copy fixes one at a time or as one script. The sample above opens here too.</p>
          <figure className="mt-10">
            <div className="relative">
              <Image src="/shots/workbench-dark.png" alt="The workbench with the sample analyzed: both posture indexes, a map of the network and the worst findings" width={1280} height={800} className="w-full rounded-xl border shadow-[0_0_80px_-20px_rgba(0,200,248,0.25)] light:hidden" loading="eager" />
              <Image src="/shots/workbench-light.png" alt="The workbench with the sample analyzed: both posture indexes, a map of the network and the worst findings" width={1280} height={800} className="hidden w-full rounded-xl border light:block" loading="eager" />
            </div>
          </figure>
        </div>
      </section>

      <section id="how" className="border-t scroll-mt-4">
        <div className="page grid grid-cols-1 gap-8 py-16 md:grid-cols-[auto_1fr] md:gap-16">
          <div>
            <h2 className="text-h1 text-head">Three moves.</h2>
            <p className="mt-2 max-w-[42ch]">No setup, no live connection, no account.</p>
          </div>
          <ol className="flex flex-col divide-y">
            {[
              ['Open a file', 'A Packet Tracer .pkt or .pka. It is read in the browser and nothing is sent anywhere.'],
              ['See what is wrong', 'A health and a security index, a map of the network with the problems marked, and every finding ranked worst first with the offending lines.'],
              ['Fix it', 'Each finding comes with the commands to run. Copy them one at a time or as one script, and fill in any blanks first.'],
            ].map(([title, text], i) => (
              <li key={title} className="group flex items-start gap-6 py-6 first:pt-0 last:pb-0">
                <span className="w-12 shrink-0 font-mono text-3xl font-bold text-cyan tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <h3 className="text-h3 text-head">{title}</h3>
                  <p className="mt-2 max-w-[60ch]">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t">
        <div className="page py-20 text-center">
          <h2 className="text-h1 text-head">Point it at a network.</h2>
          <p className="mx-auto mt-3 max-w-[46ch]">Try the sample again, or open one of your own.</p>
          <div className="mt-8 flex justify-center">
            <Actions />
          </div>
        </div>
      </section>

      <footer className="border-t">
        <div className="page flex flex-wrap items-center justify-between gap-4 py-8 text-xs text-muted">
          <span className="font-bold text-head">PathVector</span>
          <span className="flex gap-5">
            <a href="#checks" className="hover:text-head">What it checks</a>
            <a href="#how" className="hover:text-head">How it works</a>
          </span>
          <span>Config 360 · Virtual Edition</span>
        </div>
      </footer>
    </main>
  );
}
