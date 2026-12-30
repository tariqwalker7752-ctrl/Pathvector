import Image from "next/image";
import Link from "next/link";
import { CHECK_COUNT, checksIn, heroExample } from "@/components/landing/example";
import { HeroDemo } from "@/components/landing/hero-demo";
import { DrawRules } from "@/components/landing/reveal";

const PRIMARY = "sweep inline-flex h-11 items-center rounded-md bg-cyan px-5 font-semibold text-on-cyan transition-[color,transform] [--sweep-fill:var(--head)] hover:text-canvas focus-visible:text-canvas active:translate-y-px";
const GHOST = "sweep inline-flex h-11 items-center rounded-md border px-5 font-semibold text-head transition-[color,border-color,transform] [--sweep-fill:var(--surface)] hover:border-accent-shape active:translate-y-px";

const STEPS = [
  { title: "Open a topology", text: "A Packet Tracer .pkt or .pka file. It is read in your browser, and nothing is sent anywhere." },
  { title: "See what is wrong", text: "A health and a security index, a map of the network with the problems marked, and every finding ranked worst first with the offending lines." },
  { title: "Fix it", text: "Each finding comes with suggested commands. Copy them one at a time or as one script, and fill in any blanks first." },
];

const GROUPS = [
  { key: "NET", name: "Network operation", covers: "trunks, VLANs, default routes, duplicate addresses, MTU" },
  { key: "MGT", name: "Management plane", covers: "Telnet, SNMP, AAA, VTY access, passwords" },
  { key: "ACC", name: "Access layer", covers: "port security, DHCP snooping, ARP inspection" },
  { key: "CTL", name: "Control plane", covers: "routing authentication, policing, proxy ARP" },
  { key: "INF", name: "Infrastructure", covers: "logging, time, backups, outdated images" },
] as const;

function Actions() {
  return (
    <div className="flex flex-wrap gap-3">
      <Link href="/analyze" className={PRIMARY}>
        Analyze a file
      </Link>
      <Link href="/analyze?sample=1" className={GHOST}>
        See a sample
      </Link>
    </div>
  );
}

export default function Landing() {
  const { lines, flagged, finding, fix } = heroExample();
  return (
    <main id="main" className="flex-1">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "Config 360 by PathVector",
            description: "Static analysis of Cisco IOS network configurations from Packet Tracer files.",
          }).replace(/</g, "\\u003c"),
        }}
      />
      <div className="page grid grid-cols-1 items-center gap-8 py-8 lg:grid-cols-2 lg:gap-14 lg:py-16">
        <div>
          <h1 className="text-h1 text-head sm:text-display">See what&apos;s wrong with your network before it bites.</h1>
          <p className="mt-5 max-w-[46ch] text-lede">
            Open a Packet Tracer file. Config 360 reads each Cisco IOS device, finds misconfigurations and security gaps, and shows you the lines and the fix.
          </p>
          <div className="mt-8">
            <Actions />
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-xs font-medium text-muted">
            <li>Runs in your browser</li>
            <li>No agents, no account</li>
            <li>Vendor-neutral by design, Cisco IOS today</li>
          </ul>
        </div>
        <HeroDemo lines={lines} flagged={flagged} severity={finding.severity} title={finding.title} description={finding.description} fix={fix} />
      </div>

      <div className="border-y">
        <ul className="page flex flex-wrap justify-center gap-x-10 gap-y-2 py-6 text-muted">
          <li>
            Your configs <b className="font-semibold text-head">never leave your browser</b>
          </li>
          <li>
            <b className="font-semibold text-head">{CHECK_COUNT} checks</b> across routing, switching, management and access
          </li>
          <li>
            Findings quote <b className="font-semibold text-head">the lines behind them</b>
          </li>
        </ul>
      </div>

      <section id="how" className="page scroll-mt-4 py-16">
        <h2 className="text-h1 text-head">From a file to a fix in three moves.</h2>
        <p className="mt-2 max-w-[52ch]">No setup, no connection to a live network, and no account to try it.</p>
        <DrawRules className="mt-10 grid grid-cols-1 gap-7 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <span data-rule aria-hidden className="block h-0.5 bg-accent-shape" />
              <p className="mt-4 font-mono text-xs text-muted">Step {i + 1}</p>
              <h3 className="mt-2 text-h3 text-head">{step.title}</h3>
              <p className="mt-2">{step.text}</p>
            </li>
          ))}
        </DrawRules>
        <figure className="mt-12">
          <Image src="/shots/workbench-dark.png" alt="The workbench on the sample network: both posture indexes, category scores, a network map and the worst findings" width={1280} height={800} className="w-full rounded-lg border light:hidden" loading="eager" />
          <Image src="/shots/workbench-light.png" alt="The workbench on the sample network: both posture indexes, category scores, a network map and the worst findings" width={1280} height={800} className="hidden w-full rounded-lg border light:block" />
          <figcaption className="mt-3 text-xs text-muted">The workbench, showing the sample network. It is made up, with faults put in on purpose.</figcaption>
        </figure>
      </section>

      <section id="checks" className="page scroll-mt-4 pb-20">
        <h2 className="text-h1 text-head">It reads the config the way a reviewer would.</h2>
        <p className="mt-2 max-w-[60ch]">
          {CHECK_COUNT} checks, grouped by the part of the network they protect. Where one matches MITRE ATT&amp;CK or CISA/NSA hardening guidance, the finding says which.
        </p>
        <dl className="mt-8 grid grid-cols-1 gap-x-14 md:grid-cols-2">
          {GROUPS.map((group) => (
            <div key={group.key} className="flex items-baseline gap-4 border-b py-4">
              <dt className="w-36 shrink-0 font-semibold text-head">{group.name}</dt>
              <dd className="flex-1 text-muted">{group.covers}</dd>
              <dd className="font-mono text-xs text-head">{checksIn(group.key)}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs text-muted">Config 360 analyzes static configuration only. It does not watch live traffic.</p>
      </section>

      <section className="border-t py-16 text-center">
        <div className="page">
          <h2 className="text-h1 text-head">Point it at a network.</h2>
          <p className="mx-auto mt-3 max-w-[46ch]">Try the sample, or open one of your own.</p>
          <div className="mt-7 flex justify-center">
            <Actions />
          </div>
        </div>
      </section>

      <footer className="border-t">
        <div className="page flex flex-wrap items-center justify-between gap-4 py-8 text-xs text-muted">
          <span className="font-bold text-head">PathVector</span>
          <span className="flex gap-5">
            <a href="#how" className="inline-block py-2 hover:text-head">How it works</a>
            <a href="#checks" className="inline-block py-2 hover:text-head">What it checks</a>
          </span>
          <span>Config 360 · Virtual Edition</span>
        </div>
      </footer>
    </main>
  );
}
