// .pkt / .pka bytes -> devices, raw config text and cables.
// The config text returned here still contains secrets. It is input for the IOS
// parser only; never print or store it.
import { unzipSync } from 'fflate';
import { decryptPacketTracer } from './crypto';
import { child, find, findAll, parseXml, type XmlNode } from './xml';

export interface PktDevice {
  id: string;
  name: string;
  type: string;
  model: string;
  position: { x: number; y: number };
  config: string;
  /** VLAN database. Packet Tracer keeps it outside the running config. */
  vlans: { id: number; name: string }[];
  /** Port and gateway settings of PCs and servers, which have no running config. */
  addresses?: { ip: string; mask: string }[];
  gateway?: string;
}

export interface PktLink {
  a: { device: string; interface: string };
  b: { device: string; interface: string };
}

/**
 * An activity file (.pka) holds three networks. Their roles are inferred from
 * their order; Packet Tracer does not label them.
 */
export type CopyRole = 'only' | 'current' | 'initial' | 'answer' | 'unknown';
const ACTIVITY_ROLES: CopyRole[] = ['current', 'initial', 'answer'];

export interface PktCopy {
  index: number;
  role: CopyRole;
  devices: PktDevice[];
  links: PktLink[];
}

export interface PktFile {
  kind: 'network' | 'activity';
  copies: PktCopy[];
  /** The copy to analyze: the user's own work, never the answer network. */
  selected: PktCopy;
  warnings: string[];
}

/** Why a file was refused, so the app can say what to do about it. */
export type PktProblem = 'unreadable' | 'empty' | 'answer-only';

export class PktError extends Error {
  constructor(message: string, readonly problem: PktProblem = 'unreadable', options?: ErrorOptions) {
    super(message, options);
  }
}

function xmlBytes(data: Uint8Array): Uint8Array {
  // Packet Tracer 6.1 and earlier: a plain ZIP around the XML.
  if (data[0] === 0x50 && data[1] === 0x4b) {
    const files = unzipSync(data);
    const name = Object.keys(files).find((n) => n.toLowerCase().endsWith('.xml'));
    if (name) return files[name];
  }
  return decryptPacketTracer(data);
}

const text = (node: XmlNode | undefined) => node?.text.trim() ?? '';

function configText(device: XmlNode): string {
  const running = find(device, 'RUNNINGCONFIG', 'STARTUPCONFIG');
  if (!running) return '';
  const lines = running.children.filter((c) => c.tag === 'LINE');
  const joined = lines.length ? lines.map((l) => l.text).join('\n') : running.text;
  return joined.replace(/^\n+|\n+$/g, '');
}

function readVlans(device: XmlNode): PktDevice['vlans'] {
  const byId = new Map<number, string>();
  for (const list of findAll(device, 'VLANS')) {
    for (const vlan of list.children.filter((c) => c.tag === 'VLAN')) {
      const id = Number(vlan.attrs.number);
      if (Number.isInteger(id) && id > 0) byId.set(id, vlan.attrs.name ?? '');
    }
  }
  return [...byId].map(([id, name]) => ({ id, name }));
}

function readAddresses(device: XmlNode): { ip: string; mask: string }[] {
  return findAll(device, 'PORT')
    .map((port) => ({ ip: text(child(port, 'IP')), mask: text(child(port, 'SUBNET')) }))
    .filter(({ ip, mask }) => ip && mask && ip !== '0.0.0.0' && !ip.startsWith('169.254.'));
}

function readDevices(network: XmlNode): PktDevice[] {
  const byId = new Map<string, PktDevice>();
  findAll(network, 'DEVICE').forEach((element, index) => {
    const id = text(find(element, 'SAVE_REF_ID')) || element.attrs.id || `pkt-device-${index}`;
    const type = find(element, 'TYPE', 'MODEL');
    const logical = child(find(element, 'WORKSPACE'), 'LOGICAL');
    byId.set(id, {
      id,
      name: text(find(element, 'SAVE_REF_NAME', 'NAME')) || `Device-${index}`,
      type: text(type),
      model: type?.attrs.model || type?.attrs.customModel || text(find(element, 'MODEL')),
      position: { x: Number(text(child(logical, 'X'))) || 0, y: Number(text(child(logical, 'Y'))) || 0 },
      config: configText(element),
      vlans: readVlans(element),
      addresses: readAddresses(element),
      gateway: text(find(element, 'GATEWAY')) || undefined,
    });
  });
  return [...byId.values()];
}

function readLinks(network: XmlNode): PktLink[] {
  const links: PktLink[] = [];
  for (const list of findAll(network, 'LINKS')) {
    for (const link of list.children.filter((c) => c.tag === 'LINK')) {
      const cable = find(link, 'CABLE') ?? link;
      let end: 'a' | 'b' | undefined;
      const device = { a: '', b: '' };
      const port = { a: '', b: '' };
      for (const part of cable.children) {
        if (part.tag === 'FROM' || part.tag === 'TO') {
          end = part.tag === 'FROM' ? 'a' : 'b';
          device[end] = text(part);
        } else if (part.tag === 'PORT' && end && !port[end]) port[end] = text(part);
      }
      if (device.a && device.b && port.a && port.b) {
        links.push({ a: { device: device.a, interface: port.a }, b: { device: device.b, interface: port.b } });
      }
    }
  }
  return links;
}

export function decodePacketTracer(data: Uint8Array): PktFile {
  let root: XmlNode;
  try {
    root = parseXml(xmlBytes(data));
  } catch (cause) {
    throw new PktError(`Unable to read this Packet Tracer file. ${cause instanceof Error ? cause.message : ''}`.trim(), 'unreadable', { cause });
  }

  const activity = root.tag === 'PACKETTRACER5_ACTIVITY';
  const networks = activity ? root.children.filter((c) => c.tag === 'PACKETTRACER5') : [root];
  const copies: PktCopy[] = networks.map((network, index) => ({
    index,
    role: activity ? (networks.length === 3 ? ACTIVITY_ROLES[index] : 'unknown') : 'only',
    devices: readDevices(network),
    links: readLinks(network),
  }));

  // An activity with an unexpected layout could put the answer anywhere: refuse.
  if (activity && networks.length !== 3) {
    throw new PktError(`This activity file holds ${networks.length} networks instead of 3, so your own work cannot be told apart from the answer. It was not analyzed.`, 'answer-only');
  }
  const selected = copies[0];
  if (!selected || selected.devices.length === 0) {
    // Devices only in the other copies means the user has no work of their own to analyze.
    if (copies.some((c) => c.devices.length > 0)) {
      throw new PktError('Only the starting or answer network in this activity has devices, and those are never analyzed as your work.', 'answer-only');
    }
    throw new PktError('No devices found in this Packet Tracer file.', 'empty');
  }

  const warnings: string[] = [];
  if (activity) {
    warnings.push('Activity file: analyzing network 1 of 3, taken to be your current work (inferred from file order). The starting and answer networks are not scored.');
  }
  if (selected.links.length === 0) warnings.push('No cable connections were found in this file.');
  return { kind: activity ? 'activity' : 'network', copies, selected, warnings };
}
