// Access layer.
import type { Device, Interface } from '../../model';
import { isSwitch, isSwitchPort, isTrunk, nativeVlan, type Context, type Hit, type Rule } from '../context';
import { cisPending, mitre } from '../standards';

const source = (ports: Interface[]) => ports.flatMap((i) => i.source);

/** One hit per switch, listing every offending port. */
const ports = (ctx: Context, pick: (d: Device) => Interface[]): Hit[] =>
  ctx.devices.filter(isSwitch).flatMap((device) => {
    const interfaces = pick(device);
    return interfaces.length ? [{ device, interfaces, evidence: source(interfaces) }] : [];
  });

const edge = (ctx: Context, missing: (d: Device, i: Interface) => boolean) => ports(ctx, (d) => ctx.edgePorts(d).filter((i) => missing(d, i)));
const accessVlan = (i: Interface) => i.switchport?.accessVlan ?? 1;

export const accessRules: Rule[] = [
  {
    id: 'ACC-01',
    severity: 'high',
    title: 'VLAN hopping possible (native VLAN 1 or DTP)',
    description: 'A port that negotiates trunking, or a trunk using VLAN 1 untagged, lets a host reach other VLANs.',
    fix: ['interface <INTERFACE>', ' switchport mode access', ' switchport nonegotiate', '! on trunks:', ' switchport trunk native vlan <UNUSED_VLAN>'],
    mapsTo: [mitre('T1599'), cisPending('Native VLAN and DTP')],
    check: (ctx) =>
      ports(ctx, (d) =>
        d.interfaces.filter((i) => {
          if (i.shutdown || !isSwitchPort(d, i)) return false;
          const mode = i.switchport?.mode;
          if (mode === 'trunk') return nativeVlan(i) === 1;
          if (mode === 'dynamic-auto' || mode === 'dynamic-desirable') return true;
          return mode === undefined && ctx.peer(d, i) !== undefined;
        }),
      ),
  },
  {
    id: 'ACC-02',
    severity: 'medium',
    title: 'Unused ports left enabled',
    description: 'Anyone with access to the cabinet or a wall socket can plug in.',
    fix: ['interface range <PORTS>', ' switchport access vlan <PARKING_VLAN>', ' shutdown'],
    mapsTo: [cisPending('Unused switch ports')],
    check: (ctx) => ports(ctx, (d) => d.interfaces.filter((i) => !i.shutdown && isSwitchPort(d, i) && !ctx.peer(d, i))),
  },
  {
    id: 'ACC-03',
    severity: 'medium',
    title: 'No port security on user ports',
    description: 'A port accepts any number of devices and MAC addresses.',
    fix: ['interface <INTERFACE>', ' switchport port-security', ' switchport port-security maximum 2', ' switchport port-security violation restrict'],
    mapsTo: [cisPending('Port security')],
    check: (ctx) => edge(ctx, (_, i) => !i.switchport?.portSecurity),
  },
  {
    id: 'ACC-04',
    severity: 'medium',
    title: 'DHCP snooping not active on user VLANs',
    description: 'A rogue DHCP server can hand out its own gateway and read traffic.',
    fix: ['ip dhcp snooping', 'ip dhcp snooping vlan <VLANS>', 'interface <UPLINK>', ' ip dhcp snooping trust'],
    mapsTo: [mitre('T1557'), cisPending('DHCP snooping')],
    check: (ctx) => edge(ctx, (d, i) => !d.dhcpSnoopingVlans.includes(accessVlan(i))),
  },
  {
    id: 'ACC-05',
    severity: 'medium',
    title: 'Dynamic ARP inspection not active on user VLANs',
    description: 'A host can answer ARP for the gateway and sit in the middle of others.',
    fix: ['ip arp inspection vlan <VLANS>', 'interface <UPLINK>', ' ip arp inspection trust'],
    mapsTo: [mitre('T1557'), cisPending('Dynamic ARP inspection')],
    check: (ctx) => edge(ctx, (d, i) => !d.arpInspectionVlans.includes(accessVlan(i))),
  },
  {
    id: 'ACC-06',
    severity: 'medium',
    title: 'No BPDU or root guard on user ports',
    description: 'A plugged-in switch can take over spanning tree and redirect traffic.',
    fix: ['interface <INTERFACE>', ' spanning-tree portfast', ' spanning-tree bpduguard enable'],
    mapsTo: [cisPending('Spanning tree guard')],
    check: (ctx) =>
      edge(ctx, (d, i) => {
        const byDefault = d.stp.bpduGuardDefault && (i.switchport?.portfast || d.stp.portfastDefault);
        return !(i.switchport?.bpduGuard ?? byDefault) && !i.switchport?.rootGuard;
      }),
  },
  {
    id: 'ACC-07',
    severity: 'low',
    title: 'No IP source guard on user ports',
    description: 'A host can send traffic with another host’s address.',
    fix: ['interface <INTERFACE>', ' ip verify source'],
    mapsTo: [cisPending('IP source guard')],
    check: (ctx) => edge(ctx, (_, i) => !i.switchport?.ipSourceGuard),
  },
  {
    id: 'ACC-08',
    severity: 'medium',
    title: 'Trunk carries every VLAN',
    description: 'VLANs reach switches that do not need them, which widens any compromise.',
    fix: ['interface <INTERFACE>', ' switchport trunk allowed vlan <VLANS>'],
    mapsTo: [mitre('T1599'), cisPending('Trunk allowed VLAN list')],
    check: (ctx) =>
      ports(ctx, (d) =>
        d.interfaces.filter((i) => !i.shutdown && isTrunk(i) && (i.switchport?.allowedVlans === undefined || i.switchport.allowedVlans === 'all')),
      ),
  },
];
