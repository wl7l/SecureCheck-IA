/**
 * Guarda de rede contra SSRF: o detector de links só conversa com IPs PÚBLICOS, nas portas 80/443,
 * e conecta exatamente no IP que foi validado (evita DNS rebinding).
 */
import dns from 'node:dns';
import net from 'node:net';
import type { LookupFunction } from 'node:net';

function ipv4ToInt(ip: string) {
  return ip.split('.').reduce((a, o) => (a << 8) + Number(o), 0) >>> 0;
}
const V4_BLOCKS: [string, number][] = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4], ['255.255.255.255', 32],
];

export function isPublicIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const n = ipv4ToInt(ip);
    return !V4_BLOCKS.some(([base, bits]) => {
      const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
      return (n & mask) === (ipv4ToInt(base) & mask);
    });
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v === '::' || v === '::1') return false;
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPublicIp(mapped[1]);
    if (/^(fc|fd)/.test(v)) return false; // ULA
    if (/^fe[89ab]/.test(v)) return false; // link-local
    if (/^ff/.test(v)) return false; // multicast
    if (v.startsWith('2001:db8')) return false; // documentação
    if (v.startsWith('64:ff9b')) return false; // NAT64
    return true;
  }
  return false;
}

export class BlockedHostError extends Error {}

/** Resolve o nome e devolve só endereços públicos; rejeita se algum for interno. */
export async function resolvePublic(host: string): Promise<string[]> {
  if (net.isIP(host)) {
    if (!isPublicIp(host)) throw new BlockedHostError('Endereço de rede interna/reservada');
    return [host];
  }
  const addrs = await dns.promises.lookup(host, { all: true, verbatim: true });
  if (!addrs.length) throw new Error('Domínio não resolve');
  if (addrs.some((a) => !isPublicIp(a.address))) throw new BlockedHostError('O domínio aponta para uma rede interna/reservada');
  return addrs.map((a) => a.address);
}

/** lookup para http/https/tls que valida o IP no momento da conexão. */
export const guardedLookup: LookupFunction = (hostname, options, callback) => {
  resolvePublic(hostname)
    .then((ips) => {
      const ip = ips[0];
      const family = net.isIPv6(ip) ? 6 : 4;
      if ((options as { all?: boolean }).all) (callback as unknown as (e: null, a: { address: string; family: number }[]) => void)(null, [{ address: ip, family }]);
      else callback(null, ip, family);
    })
    .catch((e) => callback(e, '', 4));
};
