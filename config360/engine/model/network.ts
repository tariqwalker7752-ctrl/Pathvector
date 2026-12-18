// Vendor-neutral model. Parsers produce it; rules read only this, never raw CLI.
// An optional setting left undefined means "not stated in the config": rules
// resolve it through the platform defaults table rather than assuming "off".

/** Where a parsed fact came from. `text` must already have secrets masked. */
export interface SourceLine {
  device: string;
  line: number;
  text: string;
}

export interface Sourced {
  source: SourceLine[];
}

export type DeviceRole = 'router' | 'switch' | 'l3-switch' | 'firewall' | 'host' | 'server' | 'wireless' | 'other';

export interface OsInfo {
  family: 'ios' | 'unknown';
  version?: string;
}

export interface Interface extends Sourced {
  /** Full canonical name, e.g. "GigabitEthernet0/1". */
  name: string;
  description?: string;
  shutdown: boolean;
  addresses: { ip: string; prefix: number; secondary: boolean }[];
  mtu?: number;
  switchport?: Switchport;
  /** VLAN tag of a router subinterface. */
  dot1qVlan?: number;
  /** Routing-protocol authentication set on this interface. */
  routingAuth?: boolean;
  /** HSRP/VRRP virtual addresses answered on this interface. */
  virtualAddresses?: string[];
  channelGroup?: { id: number; mode: 'on' | 'active' | 'passive' | 'auto' | 'desirable' };
  aclIn?: string;
  aclOut?: string;
  proxyArp?: boolean;
  redirects?: boolean;
  unreachables?: boolean;
  helperAddresses: string[];
}

export interface Switchport {
  mode?: 'access' | 'trunk' | 'dynamic-auto' | 'dynamic-desirable';
  accessVlan?: number;
  voiceVlan?: number;
  nativeVlan?: number;
  /** "all" means the list was not pruned. */
  allowedVlans?: number[] | 'all';
  encapsulation?: 'dot1q' | 'isl' | 'negotiate';
  negotiate?: boolean;
  portSecurity?: boolean;
  portfast?: boolean;
  bpduGuard?: boolean;
  rootGuard?: boolean;
  dhcpSnoopingTrust?: boolean;
  arpInspectionTrust?: boolean;
  ipSourceGuard?: boolean;
}

export interface Vlan extends Sourced {
  id: number;
  name?: string;
}

export interface Route extends Sourced {
  destination: string;
  prefix: number;
  nextHop?: string;
  exitInterface?: string;
  vrf?: string;
}

export interface Acl extends Sourced {
  name: string;
  type: 'standard' | 'extended';
  entries: AclEntry[];
}

export interface AclEntry extends Sourced {
  action: 'permit' | 'deny';
  protocol: string;
  src: string;
  dst: string;
  dstPort?: string;
}

export interface ManagementLine extends Sourced {
  kind: 'console' | 'vty' | 'aux';
  range: [number, number];
  transportInput?: ('telnet' | 'ssh')[];
  accessClass?: string;
  /** Seconds. 0 means the session never times out. */
  execTimeout?: number;
  login?: 'none' | 'password' | 'local' | 'aaa';
  passwordKind?: SecretKind;
}

/** The secret itself is never stored, only how it is protected. */
export type SecretKind = 'plaintext' | 'type7' | 'md5' | 'sha256' | 'scrypt' | 'unknown';

export interface User extends Sourced {
  name: string;
  privilege?: number;
  secretKind: SecretKind;
}

export interface SnmpCommunity extends Sourced {
  /** The community string is masked; only whether it is a well-known default is kept. */
  wellKnown: boolean;
  access: 'ro' | 'rw';
  acl?: string;
}

export interface Services extends Sourced {
  telnetServer?: boolean;
  httpServer?: boolean;
  httpsServer?: boolean;
  sshVersion?: 1 | 2;
  snmpCommunities: SnmpCommunity[];
  snmpV3: boolean;
  aaaNewModel: boolean;
  enableSecret?: SecretKind;
  enablePassword?: SecretKind;
  passwordEncryption: boolean;
  logging: { hosts: string[]; buffered: boolean };
  ntpServers: string[];
  errdisableRecovery: string[];
  configArchive: boolean;
  copp: boolean;
  /** Other services seen as enabled, e.g. "finger", "tcp-small-servers". */
  other: string[];
}

export interface RoutingProcess extends Sourced {
  protocol: 'ospf' | 'eigrp' | 'rip' | 'bgp';
  id?: number;
  networks: string[];
  neighbors: { address: string; authenticated: boolean; maxPrefix?: number }[];
  authenticated: boolean;
}

export interface Stp extends Sourced {
  mode?: string;
  /** VLAN id -> configured bridge priority. */
  priorities: Record<number, number>;
  rootPrimaryVlans: number[];
  bpduGuardDefault: boolean;
  portfastDefault: boolean;
}

export interface Device {
  id: string;
  name: string;
  role: DeviceRole;
  model?: string;
  /** Where the device sits on the source file's canvas. */
  position?: { x: number; y: number };
  os: OsInfo;
  /** false when no configuration could be read for this device. */
  hasConfig: boolean;
  interfaces: Interface[];
  vlans: Vlan[];
  routes: Route[];
  defaultGateway?: string;
  /** "ip routing" is on. A multilayer switch only routes when it is. */
  ipRouting?: boolean;
  acls: Acl[];
  lines: ManagementLine[];
  users: User[];
  services: Services;
  routing: RoutingProcess[];
  stp: Stp;
  dhcpSnoopingVlans: number[];
  arpInspectionVlans: number[];
  /** ACL names used by features that are not modelled, such as NAT or VPN. */
  aclReferences: string[];
  /** Config lines the parser did not understand, reported to the user. */
  unparsedLines: SourceLine[];
}

export interface Endpoint {
  device: string;
  interface: string;
}

export interface Link {
  a: Endpoint;
  b: Endpoint;
}

export interface Subnet {
  network: string;
  prefix: number;
  members: Endpoint[];
}

export interface Network {
  devices: Device[];
  links: Link[];
  subnets: Subnet[];
  warnings: string[];
}
