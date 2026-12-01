import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { SelectField, TextField, TextareaField } from '@/components/ui/FormField';
import { LEAD_SOURCES } from '@/lib/constants';
import { istDateKey } from '@/lib/format';
import { leadSchema, validate, type FieldErrors } from '@/lib/validation';
import type { CreateLeadInput } from '@/lib/types';
import { useCreateLead, useServices } from './api';

type Values = Record<'business_name' | 'contact_person' | 'mobile' | 'whatsapp' | 'email' | 'city' | 'business_category' | 'service_id' | 'est_value' | 'lead_source' | 'first_contact_date' | 'notes', string>;
const empty = (): Values => ({ business_name: '', contact_person: '', mobile: '', whatsapp: '', email: '', city: '', business_category: '', service_id: '', est_value: '', lead_source: '', first_contact_date: istDateKey(), notes: '' });

export function LeadForm({ formId, onCreated, onBusyChange }: { formId: string; onCreated: (clientId: string) => void; onBusyChange?: (b: boolean) => void }) {
  const [v, setV] = useState<Values>(empty);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dup, setDup] = useState<{ same: true; id: string } | { same: false } | null>(null);
  const services = useServices();
  const create = useCreateLead();
  const set = (k: keyof Values) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setDup(null);
    const r = validate(leadSchema, v);
    if (r.errors) { setErrors(r.errors); return; }
    setErrors({});
    const d = r.data;
    const input: CreateLeadInput = { contact_person: d.contact_person, mobile: d.mobile };
    (['business_name', 'whatsapp', 'email', 'city', 'business_category', 'service_id', 'est_value', 'lead_source', 'first_contact_date', 'notes'] as const).forEach((k) => { if (d[k]) (input as unknown as Record<string, string>)[k] = d[k]; });
    onBusyChange?.(true);
    try {
      const res = await create.mutateAsync(input);
      if (res.status === 'created') onCreated(res.client_id);
      else setDup(res.same_owner ? { same: true, id: res.client_id } : { same: false });
    } catch { /* toast shown by the mutation */ } finally { onBusyChange?.(false); }
  };

  return (
    <form id={formId} onSubmit={submit} noValidate className="space-y-4">
      {dup && (
        <div role="alert" className="flex gap-3 rounded-xl border border-info-600/30 bg-info-50 p-3 text-sm text-info-700">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {dup.same
            ? <p>This contact is already in your client list. <Link className="font-semibold underline" to={`/partner/clients/${dup.id}`}>Open the existing client</Link>.</p>
            : <p>This contact already exists with Shree Digitax. The admin has been notified.</p>}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Contact person" value={v.contact_person} onChange={set('contact_person')} error={errors.contact_person} required autoComplete="off" data-autofocus />
        <TextField label="Business name" value={v.business_name} onChange={set('business_name')} error={errors.business_name} autoComplete="off" />
        <TextField label="Mobile" type="tel" inputMode="numeric" value={v.mobile} onChange={set('mobile')} error={errors.mobile} hint="10-digit Indian mobile number" required />
        <TextField label="WhatsApp number" type="tel" inputMode="numeric" value={v.whatsapp} onChange={set('whatsapp')} error={errors.whatsapp} hint="Leave blank if same as mobile" />
        <TextField label="Email" type="email" value={v.email} onChange={set('email')} error={errors.email} />
        <TextField label="City" value={v.city} onChange={set('city')} error={errors.city} />
        <TextField label="Business category" value={v.business_category} onChange={set('business_category')} error={errors.business_category} hint="e.g. Retail, Manufacturing, Professional" />
        <SelectField label="Service of interest" value={v.service_id} onChange={set('service_id')} error={errors.service_id}>
          <option value="">{services.isPending ? 'Loading services…' : 'Not decided yet'}</option>
          {services.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </SelectField>
        <TextField label="Estimated value (₹)" inputMode="decimal" value={v.est_value} onChange={set('est_value')} error={errors.est_value} hint="Your own estimate. Not used for commission." />
        <SelectField label="Lead source" value={v.lead_source} onChange={set('lead_source')} error={errors.lead_source}>
          <option value="">Select…</option>
          {LEAD_SOURCES.map((s) => <option key={s}>{s}</option>)}
        </SelectField>
        <TextField label="First contact date" type="date" value={v.first_contact_date} max={istDateKey()} onChange={set('first_contact_date')} error={errors.first_contact_date} />
      </div>
      <TextareaField label="Notes" value={v.notes} onChange={set('notes')} error={errors.notes} rows={3} />
      {services.isError && <p role="alert" className="text-sm text-danger-700">Services could not be loaded; you can still add the lead without one.</p>}
      <Button type="submit" className="hidden" aria-hidden tabIndex={-1}>Save</Button>
    </form>
  );
}
