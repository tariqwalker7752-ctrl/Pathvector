// What to tell someone whose file could not be analyzed.
export type Problem = 'format' | 'unreadable' | 'empty' | 'answer-only' | 'failed';

export const PROBLEMS: Record<Problem, { title: string; reason: string }> = {
  format: { title: 'That is not a Packet Tracer file', reason: 'VE reads .pkt and .pka files.' },
  unreadable: { title: 'VE could not read this file', reason: 'It may be damaged, password-protected, or saved by a Packet Tracer version VE cannot open yet.' },
  empty: { title: 'This workspace has no devices', reason: 'There is nothing to analyze. Add devices in Packet Tracer and save again.' },
  'answer-only': { title: 'VE will not analyze this activity', reason: 'It cannot find your own work in it, and it never scores the starting or answer network as yours.' },
  failed: { title: 'The analysis stopped', reason: 'Something went wrong while analyzing. Your file was not sent anywhere.' },
};
