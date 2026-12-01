import { createContext, useContext } from 'react';
import type { Partner } from '@/lib/types';

export const PartnerContext = createContext<Partner | null>(null);
/** The signed-in partner's own `partners` row (partner_id for every query/insert). Only available under <PartnerLayout>. */
export function usePartner(): Partner {
  const p = useContext(PartnerContext);
  if (!p) throw new Error('usePartner must be used inside the partner layout');
  return p;
}
