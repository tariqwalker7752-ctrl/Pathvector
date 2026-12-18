// Infrastructure.
import { OLDEST_SUPPORTED_IOS, type Rule } from '../context';
import { cisa, cisaLogging, cisPending, mitre } from '../standards';

export const infrastructureRules: Rule[] = [
  {
    id: 'INF-01',
    severity: 'medium',
    title: 'No remote logging',
    description: 'Events are lost on reboot, and an intruder can erase the only copy.',
    fix: ['logging host <SYSLOG_SERVER>', 'service timestamps log datetime msec'],
    mapsTo: [mitre('T1070'), cisaLogging('Send logs to secure central storage'), cisPending('Syslog')],
    check: (ctx) => ctx.devices.filter((d) => !d.services.logging.hosts.length).map((device) => ({ device })),
  },
  {
    id: 'INF-02',
    severity: 'medium',
    title: 'No time server',
    description: 'Clocks drift, so logs from different devices cannot be lined up.',
    fix: ['ntp server <NTP_SERVER>'],
    mapsTo: [cisPending('NTP')],
    check: (ctx) => ctx.devices.filter((d) => !d.services.ntpServers.length).map((device) => ({ device })),
  },
  {
    id: 'INF-03',
    severity: 'high',
    title: 'Operating system is past end of support',
    description: 'Known flaws in this release will not be fixed.',
    fix: ['! upgrade to a supported IOS release for this platform'],
    mapsTo: [mitre('T1190'), cisa('Track end-of-life announcements and upgrade')],
    check: (ctx) =>
      ctx.devices
        // An unknown version is not reported: absence of proof is not a fault.
        .filter((d) => d.os.version && parseInt(d.os.version, 10) < OLDEST_SUPPORTED_IOS)
        .map((device) => ({ device, detail: `IOS ${device.os.version}.` })),
  },
  {
    id: 'INF-04',
    severity: 'info',
    title: 'No automatic configuration backup',
    description: 'Changes cannot be tracked or rolled back from the device.',
    fix: ['archive', ' path <SERVER_PATH>', ' write-memory'],
    mapsTo: [cisa('Store configurations centrally and audit changes'), cisPending('Configuration archive')],
    check: (ctx) => ctx.devices.filter((d) => !d.services.configArchive).map((device) => ({ device })),
  },
];
