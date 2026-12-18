# Config 360: implementation plan (foundation only)

Status: approved. Building.

## 1. Problems in the spec

| # | Problem | Proposed fix |
|---|---|---|
| 1 | The spec says 34 rules but lists **37** (MGT 9, CTL 5, ACC 8, NET 11, INF 4). | Build all 37. |
| 2 | `.pkt` is **not** a plain ZIP of XML, except for very old versions (6.1 and earlier). Packet Tracer 6.2 to 9.x files are encrypted (Twofish-EAX, XOR, zlib). | Port the decoder already working in `server/services/pkt_parser.py` to TypeScript. |
| 3 | A bare `.gns3` file holds the topology only. Configs live in separate files. | Accept a portable project (`.gns3project` or `.zip`) or a folder. A bare `.gns3` gives topology plus a "no configs" warning. |
| 4 | "No false negatives" cannot be promised in general. | Wording: "possible exposure; no missed paths within the parsed model only", with what was not parsed listed. |
| 5 | Scoring was ambiguous. | **Agreed:** Health = NET, INF, CTL-01, CTL-03. Security = MGT, ACC, CTL-02, CTL-04, CTL-05. Deduct once per (rule, device), never per port. |
| 6 | Attack-path analysis feeds the security score but is not in "Build now". | Leave it out of this phase. The score is labelled "excludes attack-path exposure". |
| 7 | Many IOS features are on by default (proxy-ARP, ICMP redirects), so a missing line does not mean "off". | A small table of IOS defaults by device type, used by the rules. |
| 8 | INF-03 (outdated OS) needs a version list, and config files often show only a major version. | A small editable table; report "unknown" when unsure. |
| 9 | CIS item numbers differ between benchmark versions. I will not write them from memory. | `mapsTo` holds framework, ID, title and a `verified` flag. Unverified IDs are never cited. Send me the CIS PDF to verify them. |
| 10 | Configs contain passwords and keys. | Never output a full password, key or community string, in evidence or anywhere else. Fix commands use placeholders such as `<NEW_SECRET>`. |
| 11 | The landing page says "Live network intelligence" and "live digital twin", which contradicts "static analysis, never monitoring". | Change the copy in the UI phase. |
| 12 | "Vendor-neutral" is a property of the model. Only Cisco IOS configs will be parsed in this phase. | State it in the output. Non-IOS nodes appear as unparsed. |

**Later, not blocking:** you told me to stay on Groq for AI, and this spec says NVIDIA NIM. Please confirm before the AI prompt.

## 2. Layout

One Next.js app in `config360/`. In the UI phase the landing page is ported into it and the old Vite app is removed. Until then both exist, and Vercel is unchanged. `server/` stays as the reference for the port.

```
config360/
  app/                     Next.js placeholder page only, for now
  engine/                  no Next.js or React imports, so desktop can reuse it
    model/                 types
    parsers/pkt/           decrypt + XML -> model (primary)
    parsers/ios/           running-config text -> model (shared)
    parsers/gns3/          (secondary)
    rules/{mgt,ctl,acc,net,inf}/
    scoring/
  cli/analyze.ts
  fixtures/
  tests/
```

Libraries: Zod (input checks), fflate (ZIP and zlib), fast-xml-parser, Vitest, tsx. `graphology` arrives with attack paths.

## 3. Model

`Network { devices, links, vlans, subnets, warnings }`

`Device { id, name, role, os, interfaces, vlans, routes, acls, services, users, routing, stp, unparsedLines }`

Every parsed fact keeps its source (`device`, line number, text), so evidence is exact.

`Finding { id, severity, title, description, affectedDevices, affectedInterfaces, evidenceLines, fixCommands, mapsTo }`

## 4. Build order

`.pkt` is primary. On this computer there are 17 `.pkt`, 12 `.pka` and no GNS3 files. The current Python decoder opens 16 of the 17 `.pkt` files. The other one is an empty workspace. All 12 `.pka` activity files fail today only because of a few control bytes; with those removed, all 12 open.

| Step | Work | Done when |
|---|---|---|
| 1 | Scaffold Next.js, TypeScript, Tailwind, shadcn/ui, Vitest | Build and empty test run pass |
| 2 | Model types | Type check passes |
| 3 | `.pkt` decoder ported from Python | Same devices and links as Python on the 16 working `.pkt` files; all 12 `.pka` files open |
| 4 | IOS config parser | Unit tests per command family |
| 5 | 37 rules | Each has a test that fires and a test that stays quiet |
| 6 | Scoring | Tests for floor at 0 and category breakdown |
| 7 | CLI: `npm run analyze -- file.pkt` | Prints findings and both scores, `--json` optional |
| 8 | `.gns3` parser and sample project | Fixture parses with correct links and interface names |

A `.pka` holds three copies of the network. Step 3 must check which one is the user's current work and never analyze the answer copy by mistake.

Your real `.pkt` files stay out of the repo (it is public); test fixtures are made for the purpose, and the comparison in step 3 runs only on this computer.

## 5. Score cap (approved)

Each rule costs at most 3 devices' worth of points. Every affected device is still listed.
