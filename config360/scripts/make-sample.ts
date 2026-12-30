// Builds public/sample.pkt, a made-up network with deliberate faults, for "Try a sample".
// Run: npx tsx scripts/make-sample.ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encryptPacketTracer } from '../engine/parsers/pkt/crypto';

interface Sample {
  id: string;
  name: string;
  type: 'Router' | 'Switch' | 'Pc' | 'Server';
  model?: string;
  x: number;
  y: number;
  config?: string[];
  vlans?: [number, string][];
  ip?: [string, string, string];
}

const base = (hostname: string) => ['version 15.1', `hostname ${hostname}`, '!'];
const vty = ['line vty 0 4', ' password cisco', ' login', '!', 'end'];
const trunk = (port: string) => [`interface ${port}`, ' switchport mode trunk', '!'];
const access = (port: string, vlan: number) => [`interface ${port}`, ' switchport mode access', ` switchport access vlan ${vlan}`, '!'];

const devices: Sample[] = [
  {
    id: 'edge', name: 'Edge-R1', type: 'Router', model: '2911', x: 470, y: 90,
    config: [
      ...base('Edge-R1'), 'enable password cisco', 'snmp-server community public RO', '!',
      'interface GigabitEthernet0/0', ' ip address 10.0.0.1 255.255.255.252', '!',
      'router ospf 1', ' network 10.0.0.0 0.0.0.3 area 0', '!', ...vty,
    ],
  },
  {
    id: 'core', name: 'Core-R2', type: 'Router', model: '2911', x: 470, y: 230,
    config: [
      ...base('Core-R2'), 'enable secret 5 sample-hash', '!',
      'interface GigabitEthernet0/0', ' ip address 10.0.0.2 255.255.255.252', '!',
      'interface GigabitEthernet0/1.10', ' encapsulation dot1Q 10', ' ip address 192.168.10.1 255.255.255.0', '!',
      'interface GigabitEthernet0/1.20', ' encapsulation dot1Q 20', ' ip address 192.168.20.1 255.255.255.0', '!',
      'interface GigabitEthernet0/1', ' no ip address', '!',
      'router ospf 1', ' network 10.0.0.0 0.0.0.3 area 0', ' network 192.168.0.0 0.0.255.255 area 0', '!', ...vty,
    ],
  },
  {
    id: 'sw1', name: 'Floor-SW1', type: 'Switch', model: '2960-24TT', x: 470, y: 370,
    vlans: [[10, 'staff'], [20, 'guests']],
    config: [...base('Floor-SW1'), ...trunk('GigabitEthernet0/1'), ...trunk('GigabitEthernet0/2'), ...access('FastEthernet0/1', 10), ...vty],
  },
  {
    id: 'sw2', name: 'Floor-SW2', type: 'Switch', model: '2960-24TT', x: 690, y: 370,
    vlans: [[10, 'staff'], [20, 'guests']],
    config: [...base('Floor-SW2'), ...trunk('GigabitEthernet0/1'), ...access('FastEthernet0/1', 20), ...access('FastEthernet0/2', 20), ...vty],
  },
  { id: 'pc1', name: 'Staff-PC', type: 'Pc', x: 360, y: 500, ip: ['192.168.10.10', '255.255.255.0', '192.168.10.1'] },
  { id: 'pc2', name: 'Guest-PC', type: 'Pc', x: 640, y: 500, ip: ['192.168.20.10', '255.255.255.0', '192.168.20.1'] },
  { id: 'srv', name: 'Files', type: 'Server', x: 770, y: 500, ip: ['192.168.20.20', '255.255.255.0', '192.168.20.1'] },
];

const cables: [string, string, string, string][] = [
  ['edge', 'GigabitEthernet0/0', 'core', 'GigabitEthernet0/0'],
  ['core', 'GigabitEthernet0/1', 'sw1', 'GigabitEthernet0/1'],
  ['sw1', 'GigabitEthernet0/2', 'sw2', 'GigabitEthernet0/1'],
  ['sw1', 'FastEthernet0/1', 'pc1', 'FastEthernet0'],
  ['sw2', 'FastEthernet0/1', 'pc2', 'FastEthernet0'],
  ['sw2', 'FastEthernet0/2', 'srv', 'FastEthernet0'],
];

const deviceXml = (d: Sample) => `<DEVICE><ENGINE>
<TYPE model="${d.model ?? ''}">${d.type}</TYPE><NAME>${d.name}</NAME><SAVE_REF_ID>${d.id}</SAVE_REF_ID>
${d.config ? `<RUNNINGCONFIG>${d.config.map((l) => `<LINE>${l}</LINE>`).join('')}</RUNNINGCONFIG>` : ''}
${d.vlans ? `<VLANS>${d.vlans.map(([n, name]) => `<VLAN number="${n}" name="${name}"/>`).join('')}</VLANS>` : ''}
${d.ip ? `<PORT><IP>${d.ip[0]}</IP><SUBNET>${d.ip[1]}</SUBNET></PORT><GATEWAY>${d.ip[2]}</GATEWAY>` : ''}
</ENGINE><WORKSPACE><LOGICAL><X>${d.x}</X><Y>${d.y}</Y></LOGICAL></WORKSPACE></DEVICE>`;

const cableXml = ([from, fromPort, to, toPort]: (typeof cables)[number]) =>
  `<LINK><CABLE><FROM>${from}</FROM><PORT>${fromPort}</PORT><TO>${to}</TO><PORT>${toPort}</PORT></CABLE></LINK>`;

const xml = `<PACKETTRACER5><NETWORK><DEVICES>${devices.map(deviceXml).join('')}</DEVICES><LINKS>${cables.map(cableXml).join('')}</LINKS></NETWORK></PACKETTRACER5>`;
writeFileSync(join(__dirname, '..', 'public', 'sample.pkt'), encryptPacketTracer(new TextEncoder().encode(xml)));
console.log(`public/sample.pkt: ${devices.length} devices, ${cables.length} cables`);
