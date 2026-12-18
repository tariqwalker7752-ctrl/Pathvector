// Operational faults.
import type { Device, Interface, Route } from '../../model';
import { contains, DEFAULTS, isHost, isRouting, isSwitch, isSwitchPort, isTrunk, nativeVlan, type Context, type Hit, type PortRef, type Rule } from '../context';

const pair = (a: PortRef, b: PortRef, detail?: string): Hit => ({
  device: a.device,
  others: [b.device],
  interfaces: [a.iface, b.iface],
  evidence: [...a.iface.source, ...b.iface.source],
  detail,
});

const links = (ctx: Context, check: (a: PortRef, b: PortRef) => string | undefined): Hit[] =>
  ctx.cables().flatMap(([a, b]) => {
    const detail = check(a, b);
    return detail === undefined ? [] : [pair(a, b, detail)];
  });

const bothTrunks = (a: PortRef, b: PortRef) => isTrunk(a.iface) && isTrunk(b.iface);

/** null means the trunk carries everything. */
const allowed = (i: Interface) => {
  const list = i.switchport?.allowedVlans;
  return list === undefined || list === 'all' ? null : new Set(list);
};

/** VLANs one end needs that the other end's trunk list leaves out. */
function blockedVlans(a: PortRef, b: PortRef): number[] {
  if (bothTrunks(a, b)) {
    const known = new Set([...a.device.vlans, ...b.device.vlans].map((v) => v.id));
    const [left, right] = [allowed(a.iface), allowed(b.iface)];
    const hasUsers = (d: Device, v: number) => d.interfaces.some((i) => !i.shutdown && !isTrunk(i) && i.switchport?.accessVlan === v);
    // Leaving a VLAN off a trunk is good practice unless something needs it here:
    // users of that VLAN on both switches, or two explicit lists that disagree.
    return [...known].filter((v) => {
      const [onLeft, onRight] = [left?.has(v) ?? true, right?.has(v) ?? true];
      if (v === 1 || (onLeft && onRight)) return false;
      return (left !== null && right !== null && onLeft !== onRight) || (hasUsers(a.device, v) && hasUsers(b.device, v));
    });
  }
  // Router on a stick: each subinterface VLAN must be allowed on the switch trunk.
  for (const [router, trunk] of [[a, b], [b, a]]) {
    const list = isTrunk(trunk.iface) ? allowed(trunk.iface) : null;
    if (!list) continue;
    const tags = router.device.interfaces.filter((i) => i.name.startsWith(`${router.iface.name}.`) && i.dot1qVlan).map((i) => i.dot1qVlan!);
    const missing = tags.filter((v) => !list.has(v));
    if (missing.length) return missing;
  }
  return [];
}

const channelModesFail = (a: string, b: string) =>
  (a === 'on') !== (b === 'on') || (a === 'passive' && b === 'passive') || (a === 'auto' && b === 'auto');

const portSettings = (i: Interface) => JSON.stringify([i.switchport?.mode, i.switchport?.accessVlan, nativeVlan(i), i.switchport?.allowedVlans]);

const enabledAddresses = (devices: Device[]) =>
  devices.flatMap((device) =>
    device.interfaces.filter((i) => !i.shutdown).flatMap((iface) => iface.addresses.map((address) => ({ device, iface, ...address }))),
  );

/** Why a static route or gateway cannot work, or undefined when it can. */
function deadNextHop(ctx: Context, device: Device, nextHop: string): string | undefined {
  const owned = ctx.network.devices.some(
    (d) => d !== device && d.interfaces.some((i) => i.addresses.some((a) => a.ip === nextHop) || i.virtualAddresses?.includes(nextHop)),
  );
  if (owned) return undefined;
  const connected = enabledAddresses([device]).find((a) => contains(a.ip, a.prefix, nextHop));
  if (!connected) {
    // It may still be reached through another route (recursive lookup).
    return device.routes.some((r) => r.nextHop !== nextHop && r.prefix > 0 && contains(r.destination, r.prefix, nextHop))
      ? undefined
      : `${nextHop} is not on any connected network.`;
  }
  // Only judge a segment we can see: something else must be on it.
  const neighbours = enabledAddresses(ctx.network.devices).filter((a) => a.device !== device && contains(connected.ip, connected.prefix, a.ip));
  return neighbours.length ? `No device on the segment has the address ${nextHop}.` : undefined;
}

export const operationalRules: Rule[] = [
  {
    id: 'NET-01',
    severity: 'high',
    title: 'Trunk encapsulation mismatch',
    description: 'The two ends tag frames differently, so VLAN traffic does not pass.',
    fix: ['interface <INTERFACE>', ' switchport trunk encapsulation dot1q'],
    mapsTo: [],
    check: (ctx) =>
      links(ctx, (a, b) => {
        const [x, y] = [a.iface.switchport?.encapsulation, b.iface.switchport?.encapsulation];
        return x && y && x !== y && x !== 'negotiate' && y !== 'negotiate' ? `${x} on one end, ${y} on the other.` : undefined;
      }),
  },
  {
    id: 'NET-02',
    severity: 'high',
    title: 'Native VLAN mismatch across a link',
    description: 'Untagged traffic leaks from one VLAN into another.',
    fix: ['interface <INTERFACE>', ' switchport trunk native vlan <VLAN>'],
    mapsTo: [],
    check: (ctx) =>
      links(ctx, (a, b) =>
        bothTrunks(a, b) && nativeVlan(a.iface) !== nativeVlan(b.iface) ? `VLAN ${nativeVlan(a.iface)} on one end, ${nativeVlan(b.iface)} on the other.` : undefined,
      ),
  },
  {
    id: 'NET-03',
    severity: 'medium',
    title: 'VLAN not allowed along a trunk path',
    description: 'Hosts in that VLAN are cut off beyond this link.',
    fix: ['interface <INTERFACE>', ' switchport trunk allowed vlan add <VLAN>'],
    mapsTo: [],
    check: (ctx) =>
      links(ctx, (a, b) => {
        const missing = blockedVlans(a, b);
        return missing.length ? `Blocked VLANs: ${missing.join(', ')}.` : undefined;
      }),
  },
  {
    id: 'NET-04',
    severity: 'medium',
    title: 'No spanning tree root chosen',
    description: 'The root switch is picked by MAC address, often the oldest and slowest switch.',
    fix: ['spanning-tree vlan <VLANS> root primary', '! on a second switch:', 'spanning-tree vlan <VLANS> root secondary'],
    mapsTo: [],
    check: (ctx) => {
      const switches = ctx.devices.filter(isSwitch);
      const chosen = switches.some((d) => d.stp.rootPrimaryVlans.length || Object.keys(d.stp.priorities).length);
      return switches.length > 1 && !chosen ? [{ device: switches[0], others: switches.slice(1) }] : [];
    },
  },
  {
    id: 'NET-05',
    severity: 'medium',
    title: 'EtherChannel member mismatch',
    description: 'The bundle will not form, or members are suspended.',
    fix: ['interface range <MEMBERS>', ' channel-group <ID> mode active', '! match trunk and VLAN settings on every member'],
    mapsTo: [],
    check: (ctx) => {
      const local = ctx.devices.flatMap((device) => {
        const groups = new Map<number, Interface[]>();
        for (const i of device.interfaces) if (i.channelGroup) groups.set(i.channelGroup.id, [...(groups.get(i.channelGroup.id) ?? []), i]);
        return [...groups].flatMap(([id, members]) => {
          const differ = new Set(members.map((m) => `${m.channelGroup!.mode}|${portSettings(m)}`)).size > 1;
          return differ ? [{ device, interfaces: members, evidence: members.flatMap((m) => m.source), detail: `Members of group ${id} differ.` }] : [];
        });
      });
      const across = links(ctx, (a, b) => {
        const [x, y] = [a.iface.channelGroup?.mode, b.iface.channelGroup?.mode];
        if (x && y) return channelModesFail(x, y) ? `Modes "${x}" and "${y}" never form a bundle.` : undefined;
        return (x || y) && isSwitchPort(a.device, a.iface) && isSwitchPort(b.device, b.iface) ? 'Only one end is in a channel group.' : undefined;
      });
      return [...local, ...across];
    },
  },
  {
    id: 'NET-06',
    severity: 'info',
    title: 'Error-disabled ports do not recover',
    description: 'A port shut by a protection feature stays down until someone resets it.',
    fix: ['errdisable recovery cause all', 'errdisable recovery interval 300'],
    mapsTo: [],
    check: (ctx) => ctx.devices.filter((d) => isSwitch(d) && !d.services.errdisableRecovery.length).map((device) => ({ device })),
  },
  {
    id: 'NET-07',
    severity: 'critical',
    title: 'Missing default route or dead next hop',
    description: 'Traffic has nowhere to go and is dropped.',
    fix: ['ip route 0.0.0.0 0.0.0.0 <NEXT_HOP>'],
    mapsTo: [],
    check: (ctx) => {
      const hits: Hit[] = [];
      for (const device of ctx.devices.filter(isRouting)) {
        const dead = device.routes.filter((r) => r.nextHop && !r.vrf && deadNextHop(ctx, device, r.nextHop));
        const hasDefault = device.routes.some((r: Route) => r.prefix === 0);
        const addressed = device.interfaces.some((i) => !i.shutdown && i.addresses.length);
        if (dead.length) {
          hits.push({ device, evidence: dead.flatMap((r) => r.source), detail: deadNextHop(ctx, device, dead[0].nextHop!) });
        } else if (addressed && !hasDefault && !device.routing.length) {
          hits.push({ device, evidence: device.routes.flatMap((r) => r.source), detail: 'No default route and no routing protocol.' });
        }
      }
      for (const host of ctx.network.devices.filter(isHost)) {
        const detail = host.defaultGateway && host.defaultGateway !== '0.0.0.0' ? deadNextHop(ctx, host, host.defaultGateway) : undefined;
        if (detail) hits.push({ device: host, detail: `Gateway: ${detail}`, fix: ['! set the PC gateway to the router address on its network'] });
      }
      return hits;
    },
  },
  {
    id: 'NET-08',
    severity: 'high',
    title: 'Duplicate IP address or overlapping subnet',
    description: 'Two owners of one address, or two masks for one network, make traffic unpredictable.',
    fix: ['interface <INTERFACE>', ' ip address <UNIQUE_IP> <MASK>'],
    mapsTo: [],
    check: (ctx) => {
      const all = enabledAddresses(ctx.network.devices);
      const hits: Hit[] = [];
      const hit = (a: (typeof all)[number], b: (typeof all)[number], detail: string) =>
        hits.push(pair({ device: a.device, iface: a.iface }, { device: b.device, iface: b.iface }, detail));
      const owner = new Map<string, (typeof all)[number]>();
      for (const a of all) {
        const first = owner.get(a.ip);
        if (first) {
          const where = ctx.sameSegment(first, a) ? 'on the same network segment' : 'on two separate segments, so routes to it are ambiguous unless NAT hides one';
          hit(first, a, `${a.ip} is used twice, ${where}.`);
        }
        else owner.set(a.ip, a);
      }
      // Two interfaces of one router must not share address space.
      all.forEach((a, index) => {
        for (const b of all.slice(index + 1)) {
          if (a.device !== b.device || a.iface === b.iface || a.ip === b.ip) continue;
          const prefix = Math.min(a.prefix, b.prefix);
          if (contains(a.ip, prefix, b.ip)) hit(a, b, `${a.ip}/${a.prefix} overlaps ${b.ip}/${b.prefix}.`);
        }
      });
      return hits;
    },
  },
  {
    id: 'NET-09',
    severity: 'medium',
    title: 'MTU mismatch across a link',
    description: 'Large packets are dropped, and some routing protocols will not come up.',
    fix: ['interface <INTERFACE>', ' mtu <SAME_VALUE_AS_PEER>'],
    mapsTo: [],
    check: (ctx) =>
      links(ctx, (a, b) => {
        const [x, y] = [a.iface.mtu ?? DEFAULTS.mtu, b.iface.mtu ?? DEFAULTS.mtu];
        return x !== y ? `MTU ${x} on one end, ${y} on the other.` : undefined;
      }),
  },
  {
    id: 'NET-10',
    severity: 'medium',
    title: 'Referenced object is not defined',
    description: 'A missing access list or VLAN silently changes what is filtered or forwarded.',
    fix: ['! define the missing access list or VLAN, or remove the reference'],
    mapsTo: [],
    check: (ctx) =>
      ctx.devices.flatMap((device) => {
        const acls = new Set(device.acls.map((a) => a.name));
        const vlans = new Set(device.vlans.map((v) => v.id));
        const missing: string[] = [];
        const evidence: Hit['evidence'] = [];
        const used = [
          ...device.interfaces.flatMap((i) => [i.aclIn, i.aclOut].map((name) => ({ name, source: i.source }))),
          ...device.lines.map((l) => ({ name: l.accessClass, source: l.source })),
        ];
        for (const { name, source } of used) {
          if (name && !acls.has(name)) {
            missing.push(`access list ${name}`);
            evidence.push(...source);
          }
        }
        for (const i of device.interfaces) {
          const vlan = i.switchport?.accessVlan;
          if (vlans.size && vlan && vlan !== 1 && !vlans.has(vlan)) {
            missing.push(`VLAN ${vlan}`);
            evidence.push(...i.source);
          }
        }
        return missing.length ? [{ device, evidence, detail: `Missing: ${[...new Set(missing)].join(', ')}.` }] : [];
      }),
  },
  {
    id: 'NET-11',
    severity: 'info',
    title: 'Access list is defined but never used',
    description: 'Dead configuration hides the rules that are really in force.',
    fix: ['no access-list <ACL>'],
    mapsTo: [],
    check: (ctx) =>
      ctx.devices.flatMap((device) => {
        const used = new Set([
          ...device.aclReferences,
          ...device.interfaces.flatMap((i) => [i.aclIn, i.aclOut]),
          ...device.lines.map((l) => l.accessClass),
          ...device.services.snmpCommunities.map((c) => c.acl),
        ]);
        const unused = device.acls.filter((a) => !used.has(a.name));
        return unused.length
          ? [{ device, evidence: unused.flatMap((a) => a.source), detail: `Unused: ${unused.map((a) => a.name).join(', ')}.` }]
          : [];
      }),
  },
];
