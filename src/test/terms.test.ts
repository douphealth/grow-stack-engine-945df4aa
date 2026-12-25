import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROTOCOLS } from '@/lib/growos-data';
import { PROTOCOL_DAYS } from '@/lib/protocol-days';
import { PRIVACY_URL, PRO_PRICE_CENTS, SUPPORT_URL, formatUsd } from '../../shared/catalog';

const html = readFileSync(resolve(process.cwd(), 'public/terms.html'), 'utf8');
const page = new DOMParser().parseFromString(html, 'text/html');
const text = page.querySelector('main')!.textContent!.replace(/\s+/g, ' ');

describe('terms page', () => {
  it('states the numbers of the real plan and the real price', () => {
    const free = PROTOCOLS.filter((p) => !p.isPremium);
    const days = (list: typeof PROTOCOLS) => list.reduce((n, p) => n + PROTOCOL_DAYS[p.id].length, 0);
    expect(text).toContain(`${free.length} growth protocols with ${days(free)} guided days`);
    expect(text).toContain(`All ${PROTOCOLS.length} growth protocols: ${days(PROTOCOLS)} guided days`);
    expect(text).toContain(`US${formatUsd(PRO_PRICE_CENTS)}`);
  });

  it('names no refund period (the owner has not set one) and keeps the legal rights in plain sight', () => {
    const refunds = text.slice(text.indexOf('Problems and refunds'));
    expect(refunds).not.toMatch(/\d+[ -]?(calendar |business |working )?(day|week|month)/i);
    expect(text).toContain('Your legal rights');
    expect(text).toContain('Nothing on this page takes these rights away');
    expect(text).not.toMatch(/no refunds|non-refundable|all sales are final/i);
  });

  it('says where to get help and where the privacy policy is', () => {
    const links = [...page.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(links).toContain(SUPPORT_URL);
    expect(links).toContain(PRIVACY_URL);
    expect(links).toContain('/');
  });

  it('has no canonical or og:url: the proxy Worker would rewrite both to the first page', () => {
    expect(html).not.toMatch(/rel="canonical"|og:url/);
  });
});
