export interface LeakPattern {
  name: string;
  regex: RegExp;
}

// An IPv4 must not sit inside a longer number or dotted run: no digit or dot before, no digit or ".digit" after.
const BEFORE = String.raw`(?<![\d.])`;
const AFTER = String.raw`(?!\d|\.\d)`;
const OCTET = String.raw`\d{1,3}`;

function ipv4(head: string): RegExp {
  return new RegExp(`${BEFORE}${head}\\.${OCTET}\\.${OCTET}${AFTER}`, 'g');
}

/** Things that must never appear in the public demo build. Names are what the report shows. */
export const LEAK_PATTERNS: LeakPattern[] = [
  { name: 'tailscale-ipv4', regex: ipv4(String.raw`100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])`) },
  { name: 'tailscale-ipv6', regex: /fd7a:115c:a1e0:/gi },
  { name: 'tailnet-name', regex: /\.ts\.net\b/gi },
  // The demo's own public address is allowed (its link preview needs it in full); any other host is not.
  { name: 'mimbri-domain', regex: /(?<!(?<![\w.@-])vigia\.)mimbri\.com/gi },
  { name: 'private-ipv4-10', regex: ipv4(String.raw`10\.${OCTET}`) },
  { name: 'private-ipv4-172', regex: ipv4(String.raw`172\.(?:1[6-9]|2\d|3[01])`) },
  { name: 'private-ipv4-192', regex: ipv4(String.raw`192\.168`) },
  { name: 'owner-name', regex: /\barin\b/gi },
  {
    name: 'personal-email',
    regex: /[\w.+-]+@(?:gmail\.com|hotmail\.com|outlook\.com|yahoo\.com|icloud\.com|proton\.me|protonmail\.com)\b/gi,
  },
];
