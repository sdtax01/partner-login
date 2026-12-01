import { describe, expect, it } from 'vitest';
import { buildWaLink, fillTemplate, unresolvedPlaceholders } from './whatsapp';

describe('fillTemplate', () => {
  const body = 'Hello {{client_name}}, this is {{partner_name}} from {{company}} about {{service}}.';
  it('fills all four placeholders', () => {
    expect(fillTemplate(body, { client_name: 'Asha', partner_name: 'Ravi', service: 'GST Registration', company: 'Shree Digitax Solutions' }))
      .toBe('Hello Asha, this is Ravi from Shree Digitax Solutions about GST Registration.');
  });
  it('defaults company and service; keeps missing names visible for editing', () => {
    const out = fillTemplate(body, { client_name: 'Asha' });
    expect(out).toContain('Shree Digitax Solutions');
    expect(out).toContain('our services');
    expect(out).toContain('{{partner_name}}');
    expect(unresolvedPlaceholders(out)).toEqual(['{{partner_name}}']);
  });
  it('tolerates spacing and leaves unknown placeholders', () => {
    expect(fillTemplate('Hi {{ client_name }} {{other}}', { client_name: 'A' })).toBe('Hi A {{other}}');
  });
});

describe('buildWaLink', () => {
  it('builds a wa.me link with +91 and url-encoded text', () => {
    const l = buildWaLink('98765 43210', 'Hello & welcome!\nLine 2 ₹500')!;
    expect(l.startsWith('https://wa.me/919876543210?text=')).toBe(true);
    expect(l).toContain(encodeURIComponent('Hello & welcome!\nLine 2 ₹500'));
    expect(l).not.toContain(' ');
  });
  it('strips +91 / leading zeros and rejects invalid numbers', () => {
    expect(buildWaLink('+91-9876543210', 'x')).toContain('wa.me/919876543210');
    expect(buildWaLink('0987654321', 'x')).toBeNull();
    expect(buildWaLink('12345', 'x')).toBeNull();
    expect(buildWaLink(null, 'x')).toBeNull();
  });
});
