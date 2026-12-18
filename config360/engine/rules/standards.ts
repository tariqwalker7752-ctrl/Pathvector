// External references. An entry is `verified` only if the ID or heading was read
// on the publisher's page. MITRE: attack.mitre.org, checked December 2026, limited
// to techniques that list "Network Devices". CISA: "Enhanced Visibility and
// Hardening Guidance for Communications Infrastructure", published 4 Dec 2024.
// CIS numbers are deliberately empty until checked against the benchmark PDFs.
import type { StandardRef } from '../model';

export const mitre = (id: keyof typeof TECHNIQUES): StandardRef => ({
  framework: 'MITRE ATT&CK',
  id,
  title: TECHNIQUES[id],
  verified: true,
});

export const TECHNIQUES = {
  T1040: 'Network Sniffing',
  T1070: 'Indicator Removal',
  T1078: 'Valid Accounts',
  T1110: 'Brute Force',
  T1190: 'Exploit Public-Facing Application',
  T1557: 'Adversary-in-the-Middle',
  T1599: 'Network Boundary Bridging',
  'T1602/001': 'Data from Configuration Repository: SNMP (MIB Dump)',
  'T1602/002': 'Data from Configuration Repository: Network Device Configuration Dump',
};

const HARDENING = 'Hardening Systems and Devices: Protocols and Management Processes';
const cisaRef = (id: string) => (title: string): StandardRef => ({ framework: 'CISA/NSA', id, title, verified: true });
export const cisa = cisaRef(HARDENING);
export const cisaCisco = cisaRef('Cisco-Specific Guidance');
export const cisaLogging = cisaRef('Strengthening Visibility: Monitoring');

/** A slot to fill from the CIS PDFs. Never shown while unverified. */
export const cisPending = (topic: string): StandardRef => ({ framework: 'CIS', id: '', title: topic, verified: false });
