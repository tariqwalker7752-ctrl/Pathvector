// Management plane.
import type { Device, ManagementLine, SecretKind, SourceLine } from '../../model';
import { DEFAULTS, type Context, type Hit, type Rule } from '../context';
import { cisa, cisaCisco, cisPending, mitre } from '../standards';

const each = (ctx: Context, check: (d: Device) => Omit<Hit, 'device'> | undefined): Hit[] =>
  ctx.devices.flatMap((device) => {
    const hit = check(device);
    return hit ? [{ device, ...hit }] : [];
  });

const transport = (line: ManagementLine) => line.transportInput ?? DEFAULTS.vtyTransport;
const vty = (d: Device) => d.lines.filter((l) => l.kind === 'vty');
/** VTY lines that accept remote sessions at all. */
const openVty = (d: Device) => vty(d).filter((l) => transport(l).length > 0);
const lines = (entries: { source: SourceLine[] }[]) => entries.flatMap((e) => e.source);
/** Lines of the settings block that start with one of these words. */
const serviceLines = (d: Device, start: RegExp) => d.services.source.filter((s) => start.test(s.text));
const weak = (kind?: SecretKind) => kind === 'plaintext' || kind === 'type7';

export const managementRules: Rule[] = [
  {
    id: 'MGT-01',
    severity: 'high',
    title: 'Telnet or HTTP management enabled',
    description: 'Telnet and HTTP send logins in clear text, so anyone on the path can read them.',
    fix: ['no ip http server', 'line vty 0 15', ' transport input ssh'],
    mapsTo: [mitre('T1040'), cisaCisco('Disable plaintext web management and allow only SSH on VTY lines'), cisPending('Telnet and HTTP management')],
    check: (ctx) =>
      each(ctx, (d) => {
        const telnet = vty(d).filter((l) => transport(l).includes('telnet'));
        if (!telnet.length && !d.services.httpServer) return;
        return { evidence: [...lines(telnet), ...serviceLines(d, /^ip http server/)] };
      }),
  },
  {
    id: 'MGT-02',
    severity: 'high',
    title: 'SSH is not limited to version 2',
    description: 'Without "ip ssh version 2" the device can still accept the broken SSHv1 protocol.',
    fix: ['ip ssh version 2'],
    mapsTo: [mitre('T1557'), cisa('Use only SSH version 2'), cisPending('SSH version')],
    check: (ctx) =>
      each(ctx, (d) => {
        const ssh = vty(d).filter((l) => l.transportInput?.includes('ssh'));
        if (!ssh.length || d.services.sshVersion === 2) return;
        return { evidence: [...lines(ssh), ...serviceLines(d, /^ip ssh version/)] };
      }),
  },
  {
    id: 'MGT-03',
    severity: 'critical',
    title: 'SNMP v1/v2c community configured',
    description: 'A community string is a shared password sent in clear text. Default strings are guessed first.',
    fix: ['no snmp-server community <COMMUNITY>', 'snmp-server group <GROUP> v3 priv', 'snmp-server user <USER> <GROUP> v3 auth sha <NEW_SECRET> priv aes 128 <NEW_SECRET>'],
    mapsTo: [mitre('T1602/001'), cisa('Use only SNMPv3 with authentication and encryption'), cisPending('SNMP communities')],
    check: (ctx) =>
      each(ctx, (d) => {
        const all = d.services.snmpCommunities;
        if (!all.length) return;
        return { evidence: lines(all), detail: all.some((c) => c.wellKnown) ? 'At least one is a well-known default string.' : undefined };
      }),
  },
  {
    id: 'MGT-04',
    severity: 'high',
    title: 'No access list on VTY lines',
    description: 'Any address that can reach the device can try to log in.',
    fix: ['access-list <ACL> permit <MGMT_SUBNET> <WILDCARD>', 'line vty 0 15', ' access-class <ACL> in'],
    mapsTo: [mitre('T1110'), cisa('Control access to VTY lines with an access list'), cisPending('VTY access control')],
    check: (ctx) =>
      each(ctx, (d) => {
        const open = openVty(d).filter((l) => !l.accessClass);
        return open.length ? { evidence: lines(open) } : undefined;
      }),
  },
  {
    id: 'MGT-05',
    severity: 'medium',
    title: 'No central authentication (AAA)',
    description: 'Logins rely on local passwords, with no central control or record of who did what.',
    fix: ['aaa new-model', 'aaa authentication login default group tacacs+ local'],
    mapsTo: [mitre('T1078'), cisa('Use a central AAA server and keep local accounts for emergencies'), cisPending('AAA')],
    check: (ctx) => each(ctx, (d) => (d.services.aaaNewModel ? undefined : {})),
  },
  {
    id: 'MGT-06',
    severity: 'high',
    title: 'Weak password storage or no enable secret',
    description: 'Plain and type 7 passwords can be read straight from a copy of the config.',
    fix: ['enable algorithm-type scrypt secret <NEW_SECRET>', 'username <USER> algorithm-type scrypt secret <NEW_SECRET>', 'no enable password'],
    mapsTo: [mitre('T1602/002'), mitre('T1078'), cisaCisco('Store passwords with strong hashing; avoid types 5 and 7'), cisPending('Password storage')],
    check: (ctx) =>
      each(ctx, (d) => {
        const users = d.users.filter((u) => weak(u.secretKind));
        const lineKeys = d.lines.filter((l) => weak(l.passwordKind));
        const enable = weak(d.services.enablePassword);
        if (d.services.enableSecret && !users.length && !lineKeys.length && !enable) return;
        return {
          evidence: [...lines(users), ...lines(lineKeys).filter((s) => /^password /.test(s.text)), ...serviceLines(d, /^enable /)],
          detail: d.services.enableSecret ? 'Some passwords are stored in a readable form.' : 'No enable secret is set.',
        };
      }),
  },
  {
    id: 'MGT-07',
    severity: 'medium',
    title: 'Idle sessions are not closed',
    description: 'A console or VTY session left open can be used by whoever finds it.',
    fix: ['line con 0', ' exec-timeout 10 0', 'line vty 0 15', ' exec-timeout 10 0'],
    mapsTo: [cisPending('Session timeout')],
    check: (ctx) =>
      each(ctx, (d) => {
        const idle = d.lines.filter((l) => l.execTimeout !== undefined && (l.execTimeout === 0 || l.execTimeout > DEFAULTS.execTimeout));
        return idle.length ? { evidence: lines(idle) } : undefined;
      }),
  },
  {
    id: 'MGT-08',
    severity: 'high',
    title: 'Management reachable from user networks',
    description: 'The device has an address in a network with PCs or servers and nothing limits who may log in.',
    fix: ['interface vlan <MGMT_VLAN>', ' ip address <MGMT_IP> <MASK>', 'line vty 0 15', ' access-class <MGMT_ACL> in'],
    mapsTo: [mitre('T1110'), cisa('Manage devices over a separate out-of-band network'), cisPending('Management plane separation')],
    check: (ctx) =>
      each(ctx, (d) => {
        if (!openVty(d).some((l) => !l.accessClass)) return;
        const exposed = d.interfaces.filter((i) => !i.shutdown && ctx.facesUsers(i));
        return exposed.length ? { interfaces: exposed, evidence: lines(exposed) } : undefined;
      }),
  },
  {
    id: 'MGT-09',
    severity: 'medium',
    title: 'Unneeded services enabled',
    description: 'Each extra service is one more thing an attacker can talk to.',
    fix: ['no service finger', 'no service tcp-small-servers', 'no service udp-small-servers', 'no ip bootp server'],
    mapsTo: [mitre('T1190'), cisa('Disable unnecessary and plaintext services'), cisPending('Unneeded services')],
    check: (ctx) =>
      each(ctx, (d) =>
        d.services.other.length ? { evidence: serviceLines(d, /^(service |ip (finger|bootp))/), detail: `Enabled: ${d.services.other.join(', ')}.` } : undefined,
      ),
  },
];
