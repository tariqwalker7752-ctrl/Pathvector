// Every config line passes through here before it is stored anywhere.
export const HIDDEN = '<hidden>';

// Group 1 is safe to keep. Group 2, when present, is a harmless tail to keep too.
const RULES: RegExp[] = [
  // "snmp-server community <string> [ro|rw] [acl]"
  /^(\s*snmp-server community )\S+(.*)$/i,
  /^(\s*snmp-server host \S+(?: (?:traps|informs))?(?: version (?:1|2c|3(?: \w+)?))? )\S.*$/i,
  /^(\s*snmp-server user \S+ \S+ .*?\b(?:auth|priv) )\S.*$/i,
  /^(\s*(?:ip ospf )?message-digest-key \d+ md5(?: \d(?= ))? )\S.*$/i,
  /^(\s*ntp authentication-key \d+ md5 )\S.*$/i,
  /^(\s*standby (?:\d+ )?authentication(?: md5 key-string)?(?: text)?(?: \d(?= ))? )\S.*$/i,
  /^(\s*crypto isakmp key(?: \d(?= ))? )\S+(.*)$/i,
  /^(\s*(?:tacacs-server|radius-server) (?:host .*?)?key(?: \d(?= ))? )\S.*$/i,
  // Anything else: keep the keyword and the encryption type digit, hide the rest.
  /^(.*?\b(?:password|secret|key-string|authentication-key|pre-shared-key|wpa-psk ascii)(?: \d(?= ))? )\S.*$/i,
  /^(\s*key(?: \d(?= ))? )(?!chain\b)(?!\d+\s*$)\S.*$/i,
];

export function maskLine(line: string): string {
  if (/^\s*(no )?service password-encryption\b/i.test(line)) return line;
  for (const pattern of RULES) {
    const match = line.match(pattern);
    if (match) return match[1] + HIDDEN + (match[2] ?? '');
  }
  return line;
}
