// Example saved analyses, so History can be designed before the database exists. Not real results.
export interface Saved {
  id: string;
  file: string;
  date: string;
  health: number;
  security: number;
  rules: string[];
}

export const EXAMPLES: Saved[] = [
  { id: 'a', file: 'campus-lab-v1.pkt', date: '2026-11-02', health: 71, security: 28, rules: ['MGT-01', 'MGT-03', 'ACC-01', 'CTL-02', 'NET-04', 'INF-01'] },
  { id: 'b', file: 'campus-lab-v2.pkt', date: '2026-11-20', health: 82, security: 46, rules: ['MGT-01', 'ACC-01', 'CTL-02', 'INF-01'] },
  { id: 'c', file: 'campus-lab-v3.pkt', date: '2026-12-14', health: 90, security: 68, rules: ['CTL-02', 'INF-01', 'NET-01'] },
];
