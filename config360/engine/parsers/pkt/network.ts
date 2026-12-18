// Decoded Packet Tracer copy -> vendor-neutral Network.
import type { Device, DeviceRole, Endpoint, Network, Subnet } from '../../model';
import { canonicalInterface } from '../ios/names';
import { emptyDevice, emptyInterface, parseIosConfig, prefixLength } from '../ios/parse';
import type { PktDevice, PktFile } from './decode';

const ROLES: Record<string, DeviceRole> = {
  router: 'router',
  switch: 'switch',
  multilayerswitch: 'l3-switch',
  asa: 'firewall',
  pc: 'host',
  laptop: 'host',
  pda: 'host',
  tabletpc: 'host',
  printer: 'host',
  server: 'server',
  accesspoint: 'wireless',
  lightweightaccesspoint: 'wireless',
  wirelesslancontroller: 'wireless',
};
/** Cabinet furniture, not network devices. */
const IGNORED = new Set(['powerdistributiondevice', 'patchpanel', 'wallmount']);
const IOS_ROLES = new Set<DeviceRole>(['router', 'switch', 'l3-switch']);

const key = (type: string) => type.toLowerCase().replace(/[^a-z]/g, '');

function toDevice(raw: PktDevice, warnings: string[]): Device {
  const meta = { id: raw.id, name: raw.name, role: ROLES[key(raw.type)] ?? 'other', model: raw.model || undefined };
  const readable = IOS_ROLES.has(meta.role) && raw.config.trim() !== '';
  const device = readable ? parseIosConfig(raw.config, meta) : emptyDevice(meta);
  if (!readable && IOS_ROLES.has(meta.role)) warnings.push(`${raw.name}: no configuration found, so it was not analyzed.`);
  device.position = raw.position;
  if (meta.role === 'firewall') warnings.push(`${raw.name}: ASA configurations are not supported yet, so it was not analyzed.`);
  if (readable) {
    for (const vlan of raw.vlans) {
      // 1002-1005 are reserved legacy VLANs present on every switch.
      if ((vlan.id >= 1002 && vlan.id <= 1005) || device.vlans.some((v) => v.id === vlan.id)) continue;
      device.vlans.push({ id: vlan.id, name: vlan.name || undefined, source: [] });
    }
  }
  return device;
}

const ipNumber = (ip: string) => ip.split('.').reduce((n, o) => n * 256 + Number(o), 0);
const ipText = (n: number) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join('.');

function subnets(network: Network): Subnet[] {
  const byKey = new Map<string, Subnet>();
  for (const device of network.devices) {
    for (const iface of device.interfaces) {
      if (iface.shutdown) continue;
      for (const { ip, prefix } of iface.addresses) {
        const size = 2 ** (32 - prefix);
        const base = ipText(Math.floor(ipNumber(ip) / size) * size);
        const id = `${base}/${prefix}`;
        let subnet = byKey.get(id);
        if (!subnet) byKey.set(id, (subnet = { network: base, prefix, members: [] }));
        subnet.members.push({ device: device.id, interface: iface.name });
      }
    }
  }
  return [...byKey.values()];
}

export function buildNetwork(file: PktFile): Network {
  const warnings = [...file.warnings];
  const kept = file.selected.devices.filter((d) => !IGNORED.has(key(d.type)));
  const network: Network = { devices: kept.map((d) => toDevice(d, warnings)), links: [], subnets: [], warnings };
  const byId = new Map(network.devices.map((d) => [d.id, d]));

  const endpoint = (end: Endpoint): Endpoint | undefined => {
    const device = byId.get(end.device);
    if (!device) return undefined;
    const name = canonicalInterface(end.interface);
    // Hosts and unreadable devices have no config, so their ports come from the cables.
    if (!device.interfaces.some((i) => i.name === name)) device.interfaces.push(emptyInterface(name));
    return { device: device.id, interface: name };
  };
  for (const link of file.selected.links) {
    const a = endpoint(link.a);
    const b = endpoint(link.b);
    if (a && b) network.links.push({ a, b });
  }
  // Hosts: put each address on the cabled port, or a placeholder when wireless.
  for (const raw of kept) {
    const device = byId.get(raw.id)!;
    if (device.role !== 'host' && device.role !== 'server') continue;
    device.defaultGateway = raw.gateway;
    raw.addresses?.forEach(({ ip, mask }, index) => {
      let iface = device.interfaces[index];
      if (!iface) device.interfaces.push((iface = emptyInterface(`NIC${index}`)));
      iface.addresses.push({ ip, prefix: prefixLength(mask), secondary: false });
    });
  }
  network.subnets = subnets(network);
  return network;
}
