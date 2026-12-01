import { normMobile } from './format';
import { COMPANY } from './constants';

export interface TemplateVars { client_name?: string | null; partner_name?: string | null; service?: string | null; company?: string | null }

/** Fills {{client_name}} {{partner_name}} {{service}} {{company}}; unknown placeholders are left visible so the partner can edit. */
export function fillTemplate(body: string, vars: TemplateVars): string {
  const v: Record<string, string> = {
    client_name: vars.client_name?.trim() || '{{client_name}}',
    partner_name: vars.partner_name?.trim() || '{{partner_name}}',
    service: vars.service?.trim() || 'our services',
    company: vars.company?.trim() || COMPANY.name,
  };
  return body.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, key: string) => v[key] ?? m);
}

export function unresolvedPlaceholders(text: string): string[] {
  return Array.from(new Set(Array.from(text.matchAll(/\{\{\s*(\w+)\s*\}\}/g), (m) => m[0])));
}

/** Click-to-chat link. Returns null when the number is not a valid 10-digit Indian mobile. */
export function buildWaLink(mobile: string | null | undefined, message: string): string | null {
  const n = normMobile(mobile);
  if (!n || !/^[6-9]\d{9}$/.test(n)) return null;
  return `https://wa.me/91${n}?text=${encodeURIComponent(message)}`;
}

export function companyWaLink(message = 'Hello Shree Digitax, I need help with the partner portal.'): string {
  return `https://wa.me/${COMPANY.phoneDigits}?text=${encodeURIComponent(message)}`;
}
