import { describe, expect, test } from 'vitest';
import { maskLine } from '../engine/parsers/ios/mask';
import { canonicalInterface } from '../engine/parsers/ios/names';
import { parseIosConfig, vlanList } from '../engine/parsers/ios/parse';
import type { PktFile } from '../engine/parsers/pkt/decode';
import { buildNetwork } from '../engine/parsers/pkt/network';

const parse = (...lines: string[]) => parseIosConfig(lines.join('\n'), { id: 'd1', name: 'R1', role: 'router' });

describe('secrets', () => {
  test.each([
    'enable secret 5 $1$mERr$SECRETVALUE',
    'enable password SECRETVALUE',
    'username admin privilege 15 password 7 SECRETVALUE',
    'snmp-server community SECRETVALUE RW 10',
    'snmp-server host 10.0.0.1 version 2c SECRETVALUE',
    ' password SECRETVALUE',
    ' neighbor 10.0.0.2 password 7 SECRETVALUE',
    ' ip ospf message-digest-key 1 md5 7 SECRETVALUE',
    ' ip ospf authentication-key SECRETVALUE',
    'crypto isakmp key SECRETVALUE address 10.0.0.2',
    'tacacs-server host 10.0.0.3 key SECRETVALUE',
    'radius-server key 7 SECRETVALUE',
    'ntp authentication-key 1 md5 SECRETVALUE 7',
    ' key-string SECRETVALUE',
    ' standby 1 authentication md5 key-string SECRETVALUE',
    'snmp-server user u g v3 auth md5 SECRETVALUE priv des SECRETVALUE',
    ' wpa-psk ascii 0 SECRETVALUE',
  ])('masks: %s', (line) => {
    expect(maskLine(line)).not.toContain('SECRETVALUE');
  });

  test('leaves ordinary lines alone', () => {
    for (const line of ['service password-encryption', 'key chain KC', ' key 1', 'ip address 10.0.0.1 255.0.0.0']) {
      expect(maskLine(line)).toBe(line);
    }
  });

  test('no secret survives anywhere in a parsed device, including banners and unknown lines', () => {
    const device = parse(
      'banner motd ^C',
      'the door code is SECRETVALUE',
      '^C',
      'enable secret 5 SECRETVALUE',
      'snmp-server community SECRETVALUE ro',
      'some-future-command password SECRETVALUE',
      'line vty 0 4',
      ' password SECRETVALUE',
    );
    expect(JSON.stringify(device)).not.toContain('SECRETVALUE');
  });
});

describe('command families', () => {
  test('interfaces and addresses', () => {
    const [i] = parse(
      'interface GigabitEthernet0/0.10',
      ' encapsulation dot1Q 10',
      ' ip address 192.168.10.1 255.255.255.0',
      ' ip access-group GUEST in',
      ' no ip proxy-arp',
      ' mtu 1400',
      ' shutdown',
    ).interfaces;
    expect(i).toMatchObject({ name: 'GigabitEthernet0/0.10', dot1qVlan: 10, aclIn: 'GUEST', proxyArp: false, mtu: 1400, shutdown: true });
    expect(i.addresses).toEqual([{ ip: '192.168.10.1', prefix: 24, secondary: false }]);
    expect(i.redirects).toBeUndefined();
  });

  test('switchports', () => {
    const [i] = parse(
      'interface FastEthernet0/1',
      ' switchport mode trunk',
      ' switchport trunk native vlan 99',
      ' switchport trunk allowed vlan 10,20-21',
      ' switchport trunk allowed vlan add 30',
      ' switchport trunk allowed vlan remove 20',
      ' switchport port-security maximum 2',
      ' spanning-tree portfast',
    ).interfaces;
    expect(i.switchport).toEqual({ mode: 'trunk', nativeVlan: 99, allowedVlans: [10, 21, 30], portfast: true });
  });

  test('management lines', () => {
    const [con, vty] = parse(
      'line con 0',
      ' exec-timeout 0 0',
      'line vty 0 4',
      ' password 7 0822455D0A16',
      ' login',
      ' transport input all',
      ' access-class 10 in',
    ).lines;
    expect(con).toMatchObject({ kind: 'console', execTimeout: 0 });
    expect(vty).toMatchObject({ kind: 'vty', range: [0, 4], passwordKind: 'type7', login: 'password', transportInput: ['telnet', 'ssh'], accessClass: '10' });
  });

  test('users and services', () => {
    const d = parse(
      'version 15.1',
      'no service password-encryption',
      'enable secret 5 $1$abc',
      'username admin secret 9 xyz',
      'username old privilege 15 password 0 xyz',
      'ip ssh version 2',
      'snmp-server community public RO',
      'logging 10.0.0.5',
      'ntp server 10.0.0.6',
      'ip http server',
    );
    expect(d.os).toEqual({ family: 'ios', version: '15.1' });
    expect(d.users.map((u) => [u.secretKind, u.privilege])).toEqual([['scrypt', undefined], ['plaintext', 15]]);
    expect(d.services).toMatchObject({
      enableSecret: 'md5',
      sshVersion: 2,
      passwordEncryption: false,
      httpServer: true,
      ntpServers: ['10.0.0.6'],
      logging: { hosts: ['10.0.0.5'] },
    });
    expect(d.services.snmpCommunities[0]).toMatchObject({ wellKnown: true, access: 'ro' });
    expect(d.unparsedLines).toEqual([]);
  });

  test('routes, ACLs and routing protocols', () => {
    const d = parse(
      'ip route 0.0.0.0 0.0.0.0 10.0.0.1',
      'ip route 10.9.0.0 255.255.0.0 Serial0/0/0',
      'access-list 10 permit 192.168.1.0 0.0.0.255',
      'ip access-list extended GUEST',
      ' 10 deny tcp any host 10.0.0.9 eq 22',
      ' permit ip any any',
      'router ospf 1',
      ' network 10.0.0.0 0.255.255.255 area 0',
      ' area 0 authentication message-digest',
      'router bgp 65000',
      ' neighbor 10.0.0.2 remote-as 65001',
      ' neighbor 10.0.0.2 maximum-prefix 100',
    );
    expect(d.routes.map((r) => [r.prefix, r.nextHop, r.exitInterface])).toEqual([
      [0, '10.0.0.1', undefined],
      [16, undefined, 'Serial0/0/0'],
    ]);
    expect(d.acls[0].entries[0]).toMatchObject({ action: 'permit', src: '192.168.1.0 0.0.0.255' });
    expect(d.acls[1].entries[0]).toMatchObject({ action: 'deny', protocol: 'tcp', src: 'any', dst: '10.0.0.9/32', dstPort: 'eq 22' });
    expect(d.routing[0]).toMatchObject({ protocol: 'ospf', authenticated: true });
    expect(d.routing[1].neighbors).toEqual([{ address: '10.0.0.2', authenticated: false, maxPrefix: 100 }]);
  });

  test('spanning tree, snooping and inspection', () => {
    const d = parse(
      'spanning-tree mode rapid-pvst',
      'spanning-tree vlan 1,10 priority 4096',
      'spanning-tree portfast bpduguard default',
      'ip dhcp snooping vlan 10',
      'ip arp inspection vlan 10-11',
    );
    expect(d.stp).toMatchObject({ mode: 'rapid-pvst', priorities: { 1: 4096, 10: 4096 }, bpduGuardDefault: true });
    expect(d.dhcpSnoopingVlans).toEqual([]); // not enabled globally
    expect(d.arpInspectionVlans).toEqual([10, 11]);
  });

  test('unknown commands are reported with their line number', () => {
    expect(parse('hostname R1', 'frobnicate now').unparsedLines).toEqual([{ device: 'd1', line: 2, text: 'frobnicate now' }]);
  });
});

test('helpers', () => {
  expect(canonicalInterface('gi0/1')).toBe('GigabitEthernet0/1');
  expect(canonicalInterface('Fa 0/2')).toBe('FastEthernet0/2');
  expect(vlanList('1,3-5')).toEqual([1, 3, 4, 5]);
});

test('builds a network with links, VLANs and subnets', () => {
  const device = (id: string, type: string, config: string) => ({
    id,
    name: id,
    type,
    model: '',
    position: { x: 0, y: 0 },
    config,
    vlans: [
      { id: 10, name: 'USERS' },
      { id: 1002, name: 'fddi-default' },
    ],
  });
  const selected = {
    index: 0,
    role: 'only' as const,
    devices: [
      device('R1', 'Router', 'interface GigabitEthernet0/0\n ip address 10.0.0.1 255.255.255.0'),
      device('SW', 'Switch', 'interface GigabitEthernet0/1\n switchport mode access'),
      device('PC', 'Pc', ''),
      device('PP', 'Patch Panel', ''),
    ],
    links: [{ a: { device: 'R1', interface: 'GigabitEthernet0/0' }, b: { device: 'PC', interface: 'FastEthernet0' } }],
  };
  const network = buildNetwork({ kind: 'network', copies: [selected], selected, warnings: [] } as PktFile);
  expect(network.devices.map((d) => [d.name, d.role])).toEqual([['R1', 'router'], ['SW', 'switch'], ['PC', 'host']]);
  expect(network.links).toHaveLength(1);
  expect(network.devices[1].vlans.map((v) => v.id)).toEqual([10]);
  expect(network.devices[2].interfaces[0].name).toBe('FastEthernet0');
  expect(network.subnets).toEqual([{ network: '10.0.0.0', prefix: 24, members: [{ device: 'R1', interface: 'GigabitEthernet0/0' }] }]);
});

test('reads PC and server addresses into the same subnets', () => {
  const host = { id: 'PC', name: 'PC', type: 'Pc', model: '', position: { x: 0, y: 0 }, config: '', vlans: [], addresses: [{ ip: '10.0.0.5', mask: '255.255.255.0' }], gateway: '10.0.0.1' };
  const selected = { index: 0, role: 'only' as const, devices: [host], links: [] };
  const network = buildNetwork({ kind: 'network', copies: [selected], selected, warnings: [] } as PktFile);
  expect(network.devices[0].defaultGateway).toBe('10.0.0.1');
  expect(network.subnets[0]).toMatchObject({ network: '10.0.0.0', members: [{ device: 'PC', interface: 'NIC0' }] });
});
