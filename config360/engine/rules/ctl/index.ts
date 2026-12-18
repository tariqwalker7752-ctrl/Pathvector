// Control plane.
import type { Interface, RoutingProcess } from '../../model';
import { DEFAULTS, isRouting, type Context, type Hit, type Rule } from '../context';
import { cisa, cisPending, mitre } from '../standards';

const routers = (ctx: Context) => ctx.devices.filter(isRouting);
const source = (items: { source: RoutingProcess['source'] }[]) => items.flatMap((i) => i.source);

/** Routed interfaces facing users or the internet that leave a feature on. */
const untrustedWith = (ctx: Context, on: (i: Interface) => boolean): Hit[] =>
  routers(ctx).flatMap((device) => {
    const interfaces = ctx.untrusted(device).filter(on);
    return interfaces.length ? [{ device, interfaces, evidence: source(interfaces) }] : [];
  });

export const controlRules: Rule[] = [
  {
    id: 'CTL-01',
    severity: 'medium',
    title: 'No control plane policing',
    description: 'A flood aimed at the router itself can starve routing and management.',
    fix: ['policy-map COPP', 'control-plane', ' service-policy input COPP'],
    mapsTo: [cisPending('Control plane policing')],
    check: (ctx) => routers(ctx).filter((d) => !d.services.copp).map((device) => ({ device })),
  },
  {
    id: 'CTL-02',
    severity: 'high',
    title: 'Routing neighbors are not authenticated',
    description: 'A rogue device on the segment can inject routes and pull traffic through itself.',
    fix: ['router ospf <ID>', ' area <AREA> authentication message-digest', 'interface <INTERFACE>', ' ip ospf message-digest-key 1 md5 <NEW_SECRET>'],
    mapsTo: [mitre('T1557'), cisa('Authenticate routing and time protocols'), cisPending('Routing protocol authentication')],
    check: (ctx) =>
      routers(ctx).flatMap((device) => {
        const onInterface = device.interfaces.some((i) => i.routingAuth);
        const open = device.routing.filter((p) =>
          p.protocol === 'bgp' ? p.neighbors.some((n) => !n.authenticated) : !p.authenticated && !onInterface,
        );
        return open.length ? [{ device, evidence: source(open), detail: `Protocols: ${open.map((p) => p.protocol.toUpperCase()).join(', ')}.` }] : [];
      }),
  },
  {
    id: 'CTL-03',
    severity: 'medium',
    title: 'No BGP prefix limit',
    description: 'A neighbor that sends too many routes can exhaust memory.',
    fix: ['router bgp <ASN>', ' neighbor <NEIGHBOR> maximum-prefix <LIMIT>'],
    mapsTo: [cisPending('BGP maximum prefix')],
    check: (ctx) =>
      routers(ctx).flatMap((device) => {
        const open = device.routing.filter((p) => p.protocol === 'bgp' && p.neighbors.some((n) => !n.maxPrefix));
        return open.length ? [{ device, evidence: source(open) }] : [];
      }),
  },
  {
    id: 'CTL-04',
    severity: 'low',
    title: 'ICMP redirects or unreachables on untrusted interfaces',
    description: 'These replies help an outsider map the network and can be used to redirect traffic.',
    fix: ['interface <INTERFACE>', ' no ip redirects', ' no ip unreachables'],
    mapsTo: [cisPending('ICMP redirects and unreachables')],
    check: (ctx) => untrustedWith(ctx, (i) => (i.redirects ?? DEFAULTS.redirects) || (i.unreachables ?? DEFAULTS.unreachables)),
  },
  {
    id: 'CTL-05',
    severity: 'low',
    title: 'Proxy ARP enabled',
    description: 'The router answers ARP for other hosts, which widens what a local attacker can reach.',
    fix: ['interface <INTERFACE>', ' no ip proxy-arp'],
    mapsTo: [mitre('T1557'), cisPending('Proxy ARP')],
    check: (ctx) => untrustedWith(ctx, (i) => i.proxyArp ?? DEFAULTS.proxyArp),
  },
];
