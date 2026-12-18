// Every rule has one network where it fires and one where it stays quiet.
import { describe, expect, test } from 'vitest';
import type { Network } from '../engine/model';
import type { PktDevice, PktFile } from '../engine/parsers/pkt/decode';
import { buildNetwork } from '../engine/parsers/pkt/network';
import { analyze, RULES } from '../engine/rules';

type Spec = { type: string; config?: string[]; ip?: string; gateway?: string; vlans?: number[] };

const router = (...config: string[]): Spec => ({ type: 'Router', config });
const sw = (...config: string[]): Spec => ({ type: 'Switch', config });
const l3 = (...config: string[]): Spec => ({ type: 'MultiLayerSwitch', config });
const pc = (ip = '10.0.0.50', gateway?: string): Spec => ({ type: 'Pc', ip, gateway });
const port = (name: string, ...lines: string[]) => [`interface ${name}`, ...lines.map((l) => ` ${l}`)];
const ip = (name: string, address: string, ...lines: string[]) => port(name, `ip address ${address} 255.255.255.0`, ...lines);
const vty = (...lines: string[]) => ['line vty 0 4', ...lines.map((l) => ` ${l}`)];

/** Links are written "A Gi0/1 B Gi0/2". */
function net(devices: Record<string, Spec>, ...links: string[]): Network {
  const list: PktDevice[] = Object.entries(devices).map(([name, s]) => ({
    id: name,
    name,
    type: s.type,
    model: '',
    position: { x: 0, y: 0 },
    // A config is never empty on a real device.
    config: s.config ? ['hostname x', ...s.config].join('\n') : '',
    vlans: (s.vlans ?? []).map((id) => ({ id, name: '' })),
    addresses: s.ip ? [{ ip: s.ip, mask: '255.255.255.0' }] : [],
    gateway: s.gateway,
  }));
  const cables = links.map((l) => {
    const [a, ai, b, bi] = l.split(' ');
    return { a: { device: a, interface: ai }, b: { device: b, interface: bi } };
  });
  const selected = { index: 0, role: 'only' as const, devices: list, links: cables };
  return buildNetwork({ kind: 'network', copies: [selected], selected, warnings: [] } as PktFile);
}

/** A switch with a PC on Fa0/1. */
const userPort = (global: string[], ...onPort: string[]) =>
  net({ S: sw(...global, ...port('Fa0/1', 'switchport mode access', 'switchport access vlan 10', ...onPort)), P: pc() }, 'S Fa0/1 P Fa0');

/** A router whose LAN has a PC. */
const lan = (...lines: string[]) => net({ R: router(...ip('Gi0/0', '10.0.0.1', ...lines)), P: pc() }, 'R Gi0/0 P Fa0');

const one = (spec: Spec) => net({ D: spec });
const trunks = (a: string[], b: string[], vlans: number[] = []) =>
  net(
    {
      A: { ...sw(...port('Gi0/1', ...a)), vlans },
      B: { ...sw(...port('Gi0/1', ...b)), vlans },
    },
    'A Gi0/1 B Gi0/1',
  );
const TRUNK = 'switchport mode trunk';

const cases: Record<string, [fires: Network, quiet: Network]> = {
  'MGT-01': [one(router(...vty('transport input telnet'))), one(router(...vty('transport input ssh')))],
  'MGT-02': [one(router(...vty('transport input ssh'))), one(router('ip ssh version 2', ...vty('transport input ssh')))],
  'MGT-03': [one(router('snmp-server community public RO')), one(router('snmp-server group ADMINS v3 priv'))],
  'MGT-04': [one(router(...vty('login local'))), one(router(...vty('access-class 10 in')))],
  'MGT-05': [one(router()), one(router('aaa new-model'))],
  'MGT-06': [one(router('enable password abc')), one(router('enable secret 5 $1$x'))],
  'MGT-07': [one(router(...vty('exec-timeout 0 0'))), one(router(...vty('exec-timeout 5 0')))],
  'MGT-08': [
    net({ R: router(...ip('Gi0/0', '10.0.0.1'), ...vty('login')), P: pc() }),
    net({ R: router(...ip('Gi0/0', '10.0.0.1'), ...vty('access-class 10 in')), P: pc() }),
  ],
  'MGT-09': [one(router('service finger')), one(router('no service finger'))],
  'CTL-01': [one(router()), one(router('control-plane', ' service-policy input COPP'))],
  'CTL-02': [
    one(router('router ospf 1', ' network 10.0.0.0 0.0.0.255 area 0')),
    one(router('router ospf 1', ' area 0 authentication message-digest')),
  ],
  'CTL-03': [
    one(router('router bgp 1', ' neighbor 10.0.0.2 remote-as 2')),
    one(router('router bgp 1', ' neighbor 10.0.0.2 remote-as 2', ' neighbor 10.0.0.2 maximum-prefix 50')),
  ],
  'CTL-04': [lan(), lan('no ip redirects', 'no ip unreachables')],
  'CTL-05': [lan(), lan('no ip proxy-arp')],
  'ACC-01': [trunks([TRUNK], [TRUNK]), trunks([TRUNK, 'switchport trunk native vlan 99'], [TRUNK, 'switchport trunk native vlan 99'])],
  'ACC-02': [one(sw(...port('Fa0/2'))), one(sw(...port('Fa0/2', 'shutdown')))],
  'ACC-03': [userPort([]), userPort([], 'switchport port-security')],
  'ACC-04': [userPort([]), userPort(['ip dhcp snooping', 'ip dhcp snooping vlan 10'])],
  'ACC-05': [userPort([]), userPort(['ip arp inspection vlan 10'])],
  'ACC-06': [userPort([]), userPort([], 'spanning-tree bpduguard enable')],
  'ACC-07': [userPort([]), userPort([], 'ip verify source')],
  'ACC-08': [trunks([TRUNK], [TRUNK]), trunks([TRUNK, 'switchport trunk allowed vlan 10'], [TRUNK, 'switchport trunk allowed vlan 10'])],
  'NET-01': [
    trunks(['switchport trunk encapsulation dot1q', TRUNK], ['switchport trunk encapsulation isl', TRUNK]),
    trunks(['switchport trunk encapsulation dot1q', TRUNK], ['switchport trunk encapsulation dot1q', TRUNK]),
  ],
  'NET-02': [trunks([TRUNK, 'switchport trunk native vlan 99'], [TRUNK]), trunks([TRUNK], [TRUNK])],
  'NET-03': [
    trunks([TRUNK, 'switchport trunk allowed vlan 10'], [TRUNK, 'switchport trunk allowed vlan 10,20'], [10, 20]),
    trunks([TRUNK, 'switchport trunk allowed vlan 10,20'], [TRUNK, 'switchport trunk allowed vlan 10,20'], [10, 20]),
  ],
  'NET-04': [net({ A: sw(), B: sw() }), net({ A: sw('spanning-tree vlan 1 root primary'), B: sw() })],
  'NET-05': [
    trunks(['channel-group 1 mode passive'], ['channel-group 1 mode passive']),
    trunks(['channel-group 1 mode active'], ['channel-group 1 mode passive']),
  ],
  'NET-06': [one(sw()), one(sw('errdisable recovery cause all'))],
  'NET-07': [
    one(router(...ip('Gi0/0', '10.0.0.1'))),
    net({ R: router(...ip('Gi0/0', '10.0.0.1'), 'ip route 0.0.0.0 0.0.0.0 10.0.0.2'), U: router(...ip('Gi0/0', '10.0.0.2'), 'router ospf 1') }),
  ],
  'NET-08': [
    net({ R: router(...ip('Gi0/0', '10.0.0.50')), P: pc('10.0.0.50') }),
    net({ R: router(...ip('Gi0/0', '10.0.0.1')), P: pc('10.0.0.50') }),
  ],
  'NET-09': [trunks(['mtu 9000'], []), trunks(['mtu 9000'], ['mtu 9000'])],
  'NET-10': [
    one(router(...ip('Gi0/0', '10.0.0.1', 'ip access-group GONE in'))),
    one(router('access-list 10 permit any', ...ip('Gi0/0', '10.0.0.1', 'ip access-group 10 in'))),
  ],
  'NET-11': [one(router('access-list 10 permit any')), one(router('access-list 10 permit any', 'ip nat inside source list 10 interface Gi0/0 overload'))],
  'INF-01': [one(router()), one(router('logging 10.0.0.9'))],
  'INF-02': [one(router()), one(router('ntp server 10.0.0.9'))],
  'INF-03': [one(router('version 12.4')), one(router('version 15.1'))],
  'INF-04': [one(router()), one(router('archive', ' path flash:cfg'))],
};

const fired = (network: Network, id: string) => analyze(network).filter((f) => f.id === id);

test('there are 37 rules with unique ids, and each has a case', () => {
  const ids = RULES.map((r) => r.id);
  expect(ids).toHaveLength(37);
  expect(new Set(ids).size).toBe(37);
  expect(Object.keys(cases).sort()).toEqual([...ids].sort());
});

describe.each(Object.entries(cases))('%s', (id, [bad, good]) => {
  test('fires', () => expect(fired(bad, id)).not.toEqual([]));
  test('stays quiet', () => expect(fired(good, id)).toEqual([]));
});

describe('cases that would give false alarms', () => {
  test('router on a stick with a blocked VLAN is caught, an allowed one is not', () => {
    const build = (list: string) =>
      net(
        {
          R: router(...port('Gi0/0.10', 'encapsulation dot1Q 10')),
          S: sw(...port('Gi0/1', TRUNK, `switchport trunk allowed vlan ${list}`)),
        },
        'R Gi0/0 S Gi0/1',
      );
    expect(fired(build('20'), 'NET-03')).toHaveLength(1);
    expect(fired(build('10'), 'NET-03')).toEqual([]);
  });

  test('pruning one end of a trunk is quiet unless both switches have users in the VLAN', () => {
    const user = [...port('Fa0/1', 'switchport mode access', 'switchport access vlan 20')];
    const pruned = ['switchport mode trunk', 'switchport trunk allowed vlan 10'];
    expect(fired(trunks(pruned, [TRUNK], [10, 20]), 'NET-03')).toEqual([]);
    const both = net({ A: { ...sw(...port('Gi0/1', ...pruned), ...user), vlans: [20] }, B: sw(...port('Gi0/1', TRUNK), ...user) }, 'A Gi0/1 B Gi0/1');
    expect(fired(both, 'NET-03')).toHaveLength(1);
  });

  test('a multilayer switch with routing off is not treated as a router', () => {
    const svi = ip('Vlan1', '10.0.0.2');
    expect(fired(one(l3(...svi)), 'NET-07')).toEqual([]);
    expect(fired(one(l3('ip routing', ...svi)), 'NET-07')).toHaveLength(1);
  });

  test('routers sharing a virtual address are not duplicates', () => {
    for (const keyword of ['standby', 'vrrp', 'glbp']) {
      const network = net({
        A: router(...ip('Gi0/0', '10.0.0.2', `${keyword} 1 ip 10.0.0.1`)),
        B: router(...ip('Gi0/0', '10.0.0.3', `${keyword} 1 ip 10.0.0.1`)),
      });
      expect(fired(network, 'NET-08')).toEqual([]);
    }
  });

  test('a duplicate address says whether the two share a segment', () => {
    const two = { A: router(...ip('Gi0/0', '10.0.0.1')), B: router(...ip('Gi0/0', '10.0.0.1')), S: sw() };
    expect(fired(net(two, 'A Gi0/0 S Fa0/1', 'B Gi0/0 S Fa0/2'), 'NET-08')[0].description).toContain('same network segment');
    expect(fired(net(two), 'NET-08')[0].description).toContain('separate segments');
  });

  test('an HSRP virtual address is a working gateway', () => {
    const network = net({
      R: l3(...ip('Vlan10', '10.0.0.2', 'standby 1 ip 10.0.0.1')),
      P: pc('10.0.0.50', '10.0.0.1'),
    });
    expect(fired(network, 'NET-07').filter((f) => f.affectedDevices.includes('P'))).toEqual([]);
  });

  test('a PC pointing at a gateway nobody has is reported', () => {
    const network = net({ R: router(...ip('Gi0/0', '10.0.0.1')), P: pc('10.0.0.50', '10.0.0.254') });
    expect(fired(network, 'NET-07').some((f) => f.affectedDevices.includes('P'))).toBe(true);
  });
});

test('findings never carry a secret, and unverified references are marked', () => {
  const findings = analyze(
    one(router('enable password SECRETVALUE', 'snmp-server community SECRETVALUE RW', 'username u password 0 SECRETVALUE', ...vty('password SECRETVALUE', 'login'))),
  );
  expect(findings.length).toBeGreaterThan(5);
  expect(JSON.stringify(findings)).not.toContain('SECRETVALUE');
  for (const ref of RULES.flatMap((r) => r.mapsTo)) expect(ref.verified).toBe(ref.framework !== 'CIS');
});
