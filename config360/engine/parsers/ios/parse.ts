// IOS running config -> one Device of the vendor-neutral model.
import type { AclEntry, Device, DeviceRole, Interface, RoutingProcess, SecretKind, SourceLine, Switchport } from '../../model';
import { toBlocks, type Block, type ConfigLine } from './blocks';
import { canonicalInterface } from './names';

export interface DeviceMeta {
  id: string;
  name: string;
  role: DeviceRole;
  model?: string;
}

export function emptyDevice(meta: DeviceMeta): Device {
  return {
    ...meta,
    os: { family: 'unknown' },
    hasConfig: false,
    interfaces: [],
    vlans: [],
    routes: [],
    acls: [],
    lines: [],
    users: [],
    services: {
      source: [],
      snmpCommunities: [],
      snmpV3: false,
      aaaNewModel: false,
      passwordEncryption: false,
      logging: { hosts: [], buffered: false },
      ntpServers: [],
      errdisableRecovery: [],
      configArchive: false,
      copp: false,
      other: [],
    },
    routing: [],
    stp: { source: [], priorities: {}, rootPrimaryVlans: [], bpduGuardDefault: false, portfastDefault: false },
    dhcpSnoopingVlans: [],
    arpInspectionVlans: [],
    aclReferences: [],
    unparsedLines: [],
  };
}

export function emptyInterface(name: string): Interface {
  return { name, shutdown: false, addresses: [], helperAddresses: [], source: [] };
}

/** "1,10-12" -> [1, 10, 11, 12] */
export function vlanList(spec: string): number[] {
  const out: number[] = [];
  for (const part of spec.split(',')) {
    const [from, to = from] = part.trim().split('-').map(Number);
    if (Number.isInteger(from) && Number.isInteger(to)) for (let v = from; v <= to && v <= 4094; v++) out.push(v);
  }
  return out;
}

export function prefixLength(mask: string): number {
  return mask.split('.').reduce((bits, octet) => bits + (Number(octet) >>> 0).toString(2).replace(/0/g, '').length, 0);
}

/** How a secret is protected, from "[type] value". The value is not kept. */
function secretKind(rest: string): SecretKind {
  const type = rest.trim().match(/^(\d) \S/)?.[1];
  if (type === undefined) return 'plaintext';
  const kinds: Record<string, SecretKind> = { '0': 'plaintext', '5': 'md5', '7': 'type7', '8': 'sha256', '9': 'scrypt' };
  return kinds[type] ?? 'unknown';
}

const isIp = (text: string | undefined) => /^\d+\.\d+\.\d+\.\d+$/.test(text ?? '');

/** Consumes one ACL address: "any", "host x", "x wildcard" or a single address. */
function address(tokens: string[]): string {
  const first = tokens.shift() ?? '';
  if (first === 'any') return 'any';
  if (first === 'host') return `${tokens.shift()}/32`;
  return isIp(tokens[0]) ? `${first} ${tokens.shift()}` : `${first}/32`;
}

function port(tokens: string[]): string | undefined {
  if (['eq', 'gt', 'lt', 'neq'].includes(tokens[0])) return `${tokens.shift()} ${tokens.shift()}`;
  if (tokens[0] === 'range') return tokens.splice(0, 3).join(' ');
  return undefined;
}

export function parseIosConfig(config: string, meta: DeviceMeta): Device {
  const device = emptyDevice(meta);
  device.hasConfig = config.trim() !== '';
  if (!device.hasConfig) return device;
  device.os = { family: 'ios' };
  const { services, stp } = device;
  const at = (line: ConfigLine): SourceLine => ({ device: meta.id, line: line.number, text: line.safe });
  const unparsed = (line: ConfigLine) => device.unparsedLines.push(at(line));
  let dhcpSnooping = false;
  const snoopingVlans: number[] = [];

  const aclNamed = (name: string, type: 'standard' | 'extended') => {
    let acl = device.acls.find((a) => a.name === name);
    if (!acl) device.acls.push((acl = { name, type, entries: [], source: [] }));
    return acl;
  };

  const aclEntry = (type: 'standard' | 'extended', words: string[], line: ConfigLine): AclEntry | undefined => {
    const tokens = [...words];
    const action = tokens.shift();
    if (action !== 'permit' && action !== 'deny') return undefined;
    if (type === 'standard') return { action, protocol: 'ip', src: address(tokens), dst: 'any', source: [at(line)] };
    const protocol = tokens.shift() ?? 'ip';
    const src = address(tokens);
    port(tokens);
    const dst = address(tokens);
    return { action, protocol, src, dst, dstPort: port(tokens), source: [at(line)] };
  };

  const parseInterface = (block: Block) => {
    const iface = emptyInterface(canonicalInterface(block.raw.slice('interface '.length)));
    iface.source.push(at(block));
    const sw = (): Switchport => (iface.switchport ??= {});
    for (const line of block.body) {
      iface.source.push(at(line));
      const t = line.raw;
      let m: RegExpMatchArray | null;
      if ((m = t.match(/^(?:standby|vrrp|glbp) (?:\d+ )?ip (\d+\.\d+\.\d+\.\d+)/))) (iface.virtualAddresses ??= []).push(m[1]);
      else if (t === 'shutdown') iface.shutdown = true;
      else if (t === 'no shutdown') iface.shutdown = false;
      else if (t.startsWith('description ')) iface.description = line.safe.slice('description '.length);
      else if ((m = t.match(/^ip address (\d\S+) (\d\S+)( secondary)?/))) iface.addresses.push({ ip: m[1], prefix: prefixLength(m[2]), secondary: !!m[3] });
      else if ((m = t.match(/^(?:ip )?mtu (\d+)/))) iface.mtu = Number(m[1]);
      else if ((m = t.match(/^encapsulation dot1q (\d+)/i))) iface.dot1qVlan = Number(m[1]);
      else if ((m = t.match(/^ip access-group (\S+) (in|out)/))) iface[m[2] === 'in' ? 'aclIn' : 'aclOut'] = m[1];
      else if ((m = t.match(/^ip helper-address (\S+)/))) iface.helperAddresses.push(m[1]);
      else if ((m = t.match(/^(no )?ip (proxy-arp|redirects|unreachables)$/))) {
        iface[m[2] === 'proxy-arp' ? 'proxyArp' : (m[2] as 'redirects' | 'unreachables')] = !m[1];
      } else if (/^ip ospf (authentication\b(?!-key)|message-digest-key)|^ip authentication (mode|key-chain) eigrp|^ip rip authentication/.test(t)) {
        iface.routingAuth = true;
      } else if ((m = t.match(/^channel-group (\d+) mode (on|active|passive|auto|desirable)/))) {
        iface.channelGroup = { id: Number(m[1]), mode: m[2] as 'on' };
      } else if ((m = t.match(/^switchport mode (access|trunk|dynamic auto|dynamic desirable)/))) {
        sw().mode = m[1].replace(' ', '-') as Switchport['mode'];
      } else if ((m = t.match(/^switchport access vlan (\d+)/))) sw().accessVlan = Number(m[1]);
      else if ((m = t.match(/^switchport voice vlan (\d+)/))) sw().voiceVlan = Number(m[1]);
      else if ((m = t.match(/^switchport trunk native vlan (\d+)/))) sw().nativeVlan = Number(m[1]);
      else if ((m = t.match(/^switchport trunk allowed vlan (?:(add|remove|except) )?(\S+)/))) {
        const [, op, spec] = m;
        const list = vlanList(spec);
        const current = sw().allowedVlans;
        const every = () => Array.from({ length: 4094 }, (_, i) => i + 1);
        if (!op) sw().allowedVlans = spec === 'all' ? 'all' : spec === 'none' ? [] : list;
        else if (op === 'add') sw().allowedVlans = current === undefined || current === 'all' ? 'all' : [...new Set([...current, ...list])];
        else sw().allowedVlans = (op === 'except' || current === undefined || current === 'all' ? every() : current).filter((v) => !list.includes(v));
      } else if ((m = t.match(/^switchport trunk encapsulation (dot1q|isl|negotiate)/))) sw().encapsulation = m[1] as 'dot1q';
      else if (t === 'switchport nonegotiate') sw().negotiate = false;
      else if (t.startsWith('switchport port-security')) {
        // Limits and violation settings only apply once port-security itself is on.
        if (t === 'switchport port-security') sw().portSecurity = true;
      } else if (/^spanning-tree portfast( edge)?( trunk)?$/.test(t)) sw().portfast = true;
      else if ((m = t.match(/^spanning-tree bpduguard (enable|disable)/))) sw().bpduGuard = m[1] === 'enable';
      else if (t === 'spanning-tree guard root') sw().rootGuard = true;
      else if (t === 'ip dhcp snooping trust') sw().dhcpSnoopingTrust = true;
      else if (t === 'ip arp inspection trust') sw().arpInspectionTrust = true;
      else if (t.startsWith('ip verify source')) sw().ipSourceGuard = true;
      // Understood, but no rule needs them.
      else if (!/^(no ip address|duplex|speed|bandwidth|clock rate|negotiation|ip nat|no cdp|cdp|ip ospf|standby|switchport$|no switchport|mls qos|mac-address)/.test(t)) unparsed(line);
    }
    device.interfaces.push(iface);
  };

  const parseLine = (block: Block) => {
    const m = block.raw.match(/^line (con|console|vty|aux)\w* (\d+)(?: (\d+))?/);
    if (!m) return unparsed(block);
    const kind = m[1] === 'vty' ? 'vty' : m[1] === 'aux' ? 'aux' : 'console';
    const entry: Device['lines'][number] = { kind, range: [Number(m[2]), Number(m[3] ?? m[2])], source: [at(block)] };
    for (const line of block.body) {
      entry.source.push(at(line));
      const t = line.raw;
      let found: RegExpMatchArray | null;
      if ((found = t.match(/^transport input (.+)/))) {
        const list = found[1].split(/\s+/);
        entry.transportInput = list.includes('all') ? ['telnet', 'ssh'] : (list.filter((p) => p === 'telnet' || p === 'ssh') as ('telnet' | 'ssh')[]);
      } else if ((found = t.match(/^access-class (\S+) in/))) entry.accessClass = found[1];
      else if ((found = t.match(/^exec-timeout (\d+)(?: (\d+))?/))) entry.execTimeout = Number(found[1]) * 60 + Number(found[2] ?? 0);
      else if (t === 'no exec-timeout') entry.execTimeout = 0;
      else if ((found = t.match(/^password (.+)/))) entry.passwordKind = secretKind(found[1]);
      else if (t === 'login') entry.login = 'password';
      else if (t === 'login local') entry.login = 'local';
      else if (t === 'no login') entry.login = 'none';
      else if (t.startsWith('login authentication ')) entry.login = 'aaa';
      else if (!/^(logging synchronous|privilege level|history|length|width|transport output|stopbits|motd-banner|timeout)/.test(t)) unparsed(line);
    }
    device.lines.push(entry);
  };

  const parseRouter = (block: Block) => {
    const m = block.raw.match(/^router (ospf|eigrp|rip|bgp)(?: (\d+))?/);
    if (!m) return unparsed(block);
    const process: RoutingProcess = {
      protocol: m[1] as RoutingProcess['protocol'],
      id: m[2] ? Number(m[2]) : undefined,
      networks: [],
      neighbors: [],
      authenticated: false,
      source: [at(block)],
    };
    const neighbor = (ip: string) => {
      let n = process.neighbors.find((x) => x.address === ip);
      if (!n) process.neighbors.push((n = { address: ip, authenticated: false }));
      return n;
    };
    for (const line of block.body) {
      process.source.push(at(line));
      const t = line.raw;
      let found: RegExpMatchArray | null;
      if ((found = t.match(/^network (.+)/))) process.networks.push(found[1]);
      else if (/^area \S+ authentication/.test(t)) process.authenticated = true;
      else if ((found = t.match(/^neighbor (\S+) password /))) neighbor(found[1]).authenticated = true;
      else if ((found = t.match(/^neighbor (\S+) maximum-prefix (\d+)/))) neighbor(found[1]).maxPrefix = Number(found[2]);
      else if ((found = t.match(/^neighbor (\S+) remote-as/))) neighbor(found[1]);
      else if (!/^(router-id|passive-interface|no passive-interface|auto-summary|no auto-summary|redistribute|default-information|version|log-adjacency|bgp |neighbor |distance|maximum-paths|eigrp |timers|variance|auto-cost|synchronization|no synchronization)/.test(t)) unparsed(line);
    }
    device.routing.push(process);
  };

  for (const block of toBlocks(config)) {
    const t = block.raw;
    let m: RegExpMatchArray | null;
    // Keeps the line as evidence for settings that live in `services`.
    const service = () => services.source.push(at(block));
    for (const l of [block, ...block.body]) {
      const used = l.raw.match(/^(?:ip nat (?:inside|outside) source list|match (?:ip )?address|distribute-list|snmp-server community \S+ (?:ro|rw)) (\S+)/i);
      if (used) device.aclReferences.push(used[1]);
    }

    if (t.startsWith('interface ') && !t.startsWith('interface range')) parseInterface(block);
    else if (t.startsWith('line ')) parseLine(block);
    else if (t.startsWith('router ')) parseRouter(block);
    else if ((m = t.match(/^version (\S+)/))) device.os.version = m[1];
    else if (t === 'ip routing') device.ipRouting = true;
    else if ((m = t.match(/^ip route (?:vrf (\S+) )?(\d\S+) (\d\S+) (\S+)(?: (\d+\.\d\S*))?/))) {
      const [, vrf, destination, mask, via, after] = m;
      device.routes.push({
        vrf,
        destination,
        prefix: prefixLength(mask),
        nextHop: isIp(via) ? via : after,
        exitInterface: isIp(via) ? undefined : canonicalInterface(via),
        source: [at(block)],
      });
    } else if ((m = t.match(/^ip default-gateway (\S+)/))) device.defaultGateway = m[1];
    else if ((m = t.match(/^access-list (\d+) (.+)/))) {
      const n = Number(m[1]);
      const type = n < 100 || (n >= 1300 && n < 2000) ? 'standard' : 'extended';
      const acl = aclNamed(m[1], type);
      const entry = aclEntry(type, m[2].split(/\s+/), block);
      if (entry) acl.entries.push(entry);
      if (entry || m[2].startsWith('remark')) acl.source.push(at(block));
      else unparsed(block);
    } else if ((m = t.match(/^ip access-list (standard|extended) (\S+)/))) {
      const type = m[1] as 'standard' | 'extended';
      const acl = aclNamed(m[2], type);
      acl.source.push(at(block));
      for (const line of block.body) {
        acl.source.push(at(line));
        const words = line.raw.replace(/^\d+ /, '').split(/\s+/);
        const entry = aclEntry(type, words, line);
        if (entry) acl.entries.push(entry);
        else if (words[0] !== 'remark') unparsed(line);
      }
    } else if ((m = t.match(/^username (\S+)/))) {
      const secret = t.match(/ (?:secret|password) (.+)$/);
      const privilege = t.match(/ privilege (\d+)/);
      device.users.push({
        name: m[1],
        privilege: privilege ? Number(privilege[1]) : undefined,
        secretKind: secret ? secretKind(secret[1]) : 'unknown',
        source: [at(block)],
      });
    } else if ((m = t.match(/^enable (secret|password)(?: level \d+)? (.+)/))) {
      services[m[1] === 'secret' ? 'enableSecret' : 'enablePassword'] = secretKind(m[2]);
      service();
    } else if ((m = t.match(/^(no )?service password-encryption/))) {
      services.passwordEncryption = !m[1];
      service();
    } else if ((m = t.match(/^(no )?ip http (server|secure-server)$/))) {
      services[m[2] === 'server' ? 'httpServer' : 'httpsServer'] = !m[1];
      service();
    } else if ((m = t.match(/^ip ssh version ([12])/))) {
      services.sshVersion = Number(m[1]) as 1 | 2;
      service();
    } else if ((m = t.match(/^snmp-server community (\S+)(?: view \S+)?(?: (ro|rw))?(?: (\S+))?/i))) {
      services.snmpCommunities.push({
        wellKnown: /^(public|private|cisco)$/i.test(m[1]),
        access: m[2]?.toLowerCase() === 'rw' ? 'rw' : 'ro',
        acl: m[3],
        source: [at(block)],
      });
      service();
    } else if (/^snmp-server (user \S+ \S+ v3|group \S+ v3)/.test(t)) {
      services.snmpV3 = true;
      service();
    } else if (t === 'aaa new-model') {
      services.aaaNewModel = true;
      service();
    } else if ((m = t.match(/^logging (?:host )?(\d+\.\d+\.\d+\.\d+)/))) {
      services.logging.hosts.push(m[1]);
      service();
    } else if (t.startsWith('logging buffered')) {
      services.logging.buffered = true;
      service();
    } else if ((m = t.match(/^ntp (?:server|peer) (\S+)/))) {
      services.ntpServers.push(m[1]);
      service();
    } else if (t.startsWith('ntp master')) {
      // The device is its own time source.
      services.ntpServers.push('local');
      service();
    } else if ((m = t.match(/^errdisable recovery cause (\S+)/))) {
      services.errdisableRecovery.push(m[1]);
      service();
    } else if (t === 'archive') {
      services.configArchive = block.body.some((l) => l.raw.startsWith('path '));
      service();
    } else if (t === 'control-plane') {
      services.copp = block.body.some((l) => l.raw.startsWith('service-policy input'));
      service();
    } else if ((m = t.match(/^(?:service (finger|tcp-small-servers|udp-small-servers|pad)|ip (finger|bootp server))$/))) {
      services.other.push(m[1] ?? m[2]);
      service();
    } else if ((m = t.match(/^spanning-tree mode (\S+)/))) {
      stp.mode = m[1];
      stp.source.push(at(block));
    } else if ((m = t.match(/^spanning-tree vlan (\S+) (?:priority (\d+)|root (primary|secondary))/))) {
      for (const vlan of vlanList(m[1])) {
        if (m[2]) stp.priorities[vlan] = Number(m[2]);
        else if (m[3] === 'primary') stp.rootPrimaryVlans.push(vlan);
      }
      stp.source.push(at(block));
    } else if ((m = t.match(/^spanning-tree portfast (?:edge )?(bpduguard )?default/))) {
      stp[m[1] ? 'bpduGuardDefault' : 'portfastDefault'] = true;
      stp.source.push(at(block));
    } else if (t === 'ip dhcp snooping') dhcpSnooping = true;
    else if ((m = t.match(/^ip dhcp snooping vlan (\S+)/))) snoopingVlans.push(...vlanList(m[1]));
    else if ((m = t.match(/^ip arp inspection vlan (\S+)/))) device.arpInspectionVlans.push(...vlanList(m[1]));
    else if ((m = t.match(/^vlan (\d+)$/))) {
      const named = block.body.find((l) => l.raw.startsWith('name '));
      device.vlans.push({ id: Number(m[1]), name: named?.raw.slice(5), source: [at(block)] });
    } else if (!/^(hostname|end$|no |boot|ip cef|ipv6 cef|ip classless|ip flow-export|ip domain|ip name-server|ip dhcp (pool|excluded)|license|spanning-tree extend|logging |service timestamps|cdp|lldp|clock|ip ssh |crypto key|vtp|mls|ip routing|ip subnet-zero|memory|redundancy|transport|multilink|login |ip ftp )/.test(t)) {
      unparsed(block);
      block.body.forEach(unparsed);
    }
  }

  // Snooping does nothing unless it is on globally and for the VLAN.
  if (dhcpSnooping) device.dhcpSnoopingVlans = snoopingVlans;
  return device;
}
