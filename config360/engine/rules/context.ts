// Shared questions rules ask about a network, and the IOS defaults they assume.
import type { Device, Endpoint, Interface, Network, RuleId, Severity, SourceLine, StandardRef } from '../model';

/** What IOS does when the config says nothing. */
export const DEFAULTS = {
  proxyArp: true,
  redirects: true,
  unreachables: true,
  nativeVlan: 1,
  mtu: 1500,
  /** Seconds. */
  execTimeout: 600,
  vtyTransport: ['telnet', 'ssh'] as ('telnet' | 'ssh')[],
};

/** IOS major versions below this are reported as outdated. Not tied to published end-of-life dates. */
export const OLDEST_CURRENT_IOS = 15;

export interface Hit {
  device: Device;
  /** Further devices, for faults that sit between devices. */
  others?: Device[];
  interfaces?: Interface[];
  evidence?: SourceLine[];
  detail?: string;
  fix?: string[];
}

export interface Rule {
  id: RuleId;
  severity: Severity;
  title: string;
  description: string;
  fix: string[];
  mapsTo: StandardRef[];
  check: (ctx: Context) => Hit[];
}

export interface PortRef {
  device: Device;
  iface: Interface;
}

const HOSTS = new Set(['host', 'server']);
export const isHost = (d: Device) => HOSTS.has(d.role);
export const isSwitch = (d: Device) => d.role === 'switch' || d.role === 'l3-switch';
export const isRouting = (d: Device) => d.role === 'router' || (d.role === 'l3-switch' && d.ipRouting === true);

export function isSwitchPort(device: Device, i: Interface): boolean {
  return isSwitch(device) && /Ethernet/.test(i.name) && !i.name.includes('.') && i.addresses.length === 0;
}

export const nativeVlan = (i: Interface) => i.switchport?.nativeVlan ?? DEFAULTS.nativeVlan;
export const isTrunk = (i: Interface) => i.switchport?.mode === 'trunk';

export function isPublic(ip: string): boolean {
  const [a, b] = ip.split('.').map(Number);
  return !(a === 10 || a === 127 || a === 0 || a >= 224 || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || (a === 169 && b === 254));
}

export const ipNumber = (ip: string) => ip.split('.').reduce((n, o) => n * 256 + Number(o), 0);
export const contains = (network: string, prefix: number, ip: string) =>
  Math.floor(ipNumber(ip) / 2 ** (32 - prefix)) === Math.floor(ipNumber(network) / 2 ** (32 - prefix));

export class Context {
  /** Network devices whose configuration was read. */
  readonly devices: Device[];
  private peers = new Map<string, PortRef>();
  private byId: Map<string, Device>;

  constructor(readonly network: Network) {
    this.byId = new Map(network.devices.map((d) => [d.id, d]));
    this.devices = network.devices.filter((d) => d.hasConfig && d.os.family === 'ios');
    for (const { a, b } of network.links) {
      const left = this.port(a);
      const right = this.port(b);
      if (left && right) {
        this.peers.set(`${a.device}|${a.interface}`, right);
        this.peers.set(`${b.device}|${b.interface}`, left);
      }
    }
  }

  private port(end: Endpoint): PortRef | undefined {
    const device = this.byId.get(end.device);
    const iface = device?.interfaces.find((i) => i.name === end.interface);
    return device && iface ? { device, iface } : undefined;
  }

  peer(device: Device, iface: Interface): PortRef | undefined {
    return this.peers.get(`${device.id}|${iface.name}`);
  }

  /** Each cable once, only where both ends have a readable config. */
  cables(): [PortRef, PortRef][] {
    const out: [PortRef, PortRef][] = [];
    for (const { a, b } of this.network.links) {
      const left = this.port(a);
      const right = this.port(b);
      if (left && right && this.devices.includes(left.device) && this.devices.includes(right.device)) out.push([left, right]);
    }
    return out;
  }

  /** Are two ports on one layer-2 segment? Cables are followed through switches only. */
  sameSegment(a: PortRef, b: PortRef): boolean {
    const seen = new Set<string>();
    const queue: PortRef[] = [a];
    while (queue.length) {
      const { device, iface } = queue.pop()!;
      // A subinterface shares the cable of its parent port.
      const physical = device.interfaces.find((i) => i.name === iface.name.split('.')[0]) ?? iface;
      const next = this.peer(device, physical);
      if (!next) continue;
      if (next.device === b.device) return true;
      if (!isSwitch(next.device) || seen.has(next.device.id)) continue;
      seen.add(next.device.id);
      for (const i of next.device.interfaces) if (i !== next.iface) queue.push({ device: next.device, iface: i });
    }
    return false;
  }

  /** Enabled switch ports with a PC or server plugged in. */
  edgePorts(device: Device): Interface[] {
    return device.interfaces.filter((i) => {
      const peer = this.peer(device, i);
      return !i.shutdown && !isTrunk(i) && isSwitchPort(device, i) && peer !== undefined && isHost(peer.device);
    });
  }

  /** Does the subnet of this interface hold a PC or server? */
  facesUsers(iface: Interface): boolean {
    return iface.addresses.some((address) =>
      this.network.devices.some(
        (d) => isHost(d) && d.interfaces.some((i) => i.addresses.some((a) => contains(address.ip, address.prefix, a.ip))),
      ),
    );
  }

  /** User-facing or internet-facing routed interfaces. */
  untrusted(device: Device): Interface[] {
    return device.interfaces.filter((i) => !i.shutdown && i.addresses.length > 0 && (i.addresses.some((a) => isPublic(a.ip)) || this.facesUsers(i)));
  }
}
