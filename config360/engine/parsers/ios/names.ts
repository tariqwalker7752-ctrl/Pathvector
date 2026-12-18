const INTERFACE_NAMES = [
  'TenGigabitEthernet',
  'GigabitEthernet',
  'FastEthernet',
  'Ethernet',
  'Serial',
  'Loopback',
  'Port-channel',
  'Tunnel',
  'Vlan',
];
const SHORT: Record<string, string> = {
  gi: 'GigabitEthernet',
  fa: 'FastEthernet',
  te: 'TenGigabitEthernet',
  po: 'Port-channel',
  eth: 'Ethernet',
};

/** "gi0/1", "Gig 0/1" and "GigabitEthernet0/1" all become "GigabitEthernet0/1". */
export function canonicalInterface(name: string): string {
  const match = name.trim().match(/^([A-Za-z-]+)\s*(\d.*)?$/);
  if (!match) return name.trim();
  const [, word, number = ''] = match;
  const lower = word.toLowerCase();
  const full = SHORT[lower] ?? INTERFACE_NAMES.find((n) => n.toLowerCase().startsWith(lower));
  return (full ?? word) + number.replace(/\s/g, '');
}
