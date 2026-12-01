import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { StatusPill } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { TextareaField, TextField } from '@/components/ui/FormField';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errors';
import { formatInr } from '@/lib/format';
import { useAdminAccess } from '../AdminContext';
import { useAdminServices, useSaveService, useToggleService } from '../api';
import { hasFieldErrors, validateService, type ServiceInput } from '../logic';
import { AsyncConfirm } from '../parts';
import type { AdminService } from '../types';

const EMPTY: ServiceInput = { slug: '', name: '', category: '', description: '', base_price: '', default_partner_pct: '', sort_order: '' };
const toInput = (s: AdminService): ServiceInput => ({ slug: s.slug, name: s.name, category: s.category, description: s.description ?? '', base_price: s.base_price == null ? '' : String(s.base_price),
  default_partner_pct: s.default_partner_pct == null ? '' : String(s.default_partner_pct), sort_order: String(s.sort_order) });

export default function ServicesPage() {
  const q = useAdminServices();
  const { can } = useAdminAccess();
  const save = useSaveService();
  const toggle = useToggleService();
  const toast = useToast();
  const canEdit = can('services');
  const [editing, setEditing] = useState<{ mode: 'create' | 'edit'; id?: string } | null>(null);
  const [v, setV] = useState<ServiceInput>(EMPTY);
  const [shown, setShown] = useState(false);
  const [pending, setPending] = useState<AdminService | null>(null);
  const errors = validateService(v, editing?.mode ?? 'create');
  const e = (k: keyof ServiceInput) => (shown ? errors[k] : undefined);
  const set = (k: keyof ServiceInput, val: string) => setV((x) => ({ ...x, [k]: val }));
  const open = (mode: 'create' | 'edit', s?: AdminService) => { setEditing({ mode, id: s?.id }); setV(s ? toInput(s) : EMPTY); setShown(false); };

  const submit = () => {
    setShown(true);
    if (!editing || hasFieldErrors(errors)) return;
    save.mutate({ mode: editing.mode, id: editing.id, input: v }, {
      onSuccess: () => { toast.success(editing.mode === 'create' ? 'Service added.' : 'Service saved.'); setEditing(null); },
      onError: (x) => toast.error(errorMessage(x)),
    });
  };

  const cols: Column<AdminService>[] = [
    { key: 'n', header: 'Service', primary: true, cell: (s) => <span className="font-medium">{s.name}</span>, sortValue: (s) => s.name },
    { key: 'c', header: 'Category', hideOnMobile: true, cell: (s) => s.category, sortValue: (s) => s.category },
    { key: 'p', header: 'Base price', hideOnMobile: true, cell: (s) => (s.base_price == null ? <span className="text-ink-muted">Quoted per client</span> : formatInr(s.base_price)) },
    { key: 'r', header: 'Default partner %', hideOnMobile: true, cell: (s) => (s.default_partner_pct == null ? <span className="text-ink-muted">Uses agreement</span> : `${s.default_partner_pct}%`) },
    { key: 's', header: 'Status', cell: (s) => <StatusPill label={s.is_active ? 'Active' : 'Inactive'} tone={s.is_active ? 'success' : 'neutral'} />, sortValue: (s) => (s.is_active ? 0 : 1) },
    ...(canEdit ? [{ key: 'a', header: 'Actions', cell: (s: AdminService) => (
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" icon={<Pencil className="h-4 w-4" aria-hidden />} onClick={() => open('edit', s)}>Edit</Button>
        <Button size="sm" variant="ghost" onClick={() => setPending(s)}>{s.is_active ? 'Deactivate' : 'Activate'}</Button>
      </div>) } as Column<AdminService>] : []),
  ];

  return (
    <>
      <PageHeader title="Service Catalogue" description="Services partners can attach to leads. Prices are optional and shown only when you set them. Commission always follows the signed agreement."
        actions={canEdit ? <Button icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => open('create')}>Add service</Button> : undefined} />
      <Card><div className="p-4">
        <DataTable label="Services" columns={cols} rows={q.data} rowKey={(s) => s.id} loading={q.isPending} error={q.error} onRetry={() => void q.refetch()} pageSize={20}
          emptyTitle="No services yet" emptyDescription="Add the first service to make it available to partners." />
      </div></Card>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.mode === 'create' ? 'Add a service' : 'Edit service'} dismissible={!save.isPending}
        footer={<><Button variant="secondary" onClick={() => setEditing(null)} disabled={save.isPending}>Cancel</Button><Button onClick={submit} loading={save.isPending}>Save service</Button></>}>
        <form noValidate onSubmit={(ev) => { ev.preventDefault(); submit(); }} className="space-y-3">
          <TextField label="Name" required value={v.name} onChange={(x) => set('name', x.target.value)} error={e('name')} data-autofocus />
          <TextField label="Slug" required value={v.slug} onChange={(x) => set('slug', x.target.value)} error={e('slug')} disabled={editing?.mode === 'edit'} hint="Used in website links. It cannot be changed later." />
          <TextField label="Category" required value={v.category} onChange={(x) => set('category', x.target.value)} error={e('category')} />
          <TextareaField label="Description" value={v.description} onChange={(x) => set('description', x.target.value)} error={e('description')} />
          <div className="grid gap-3 sm:grid-cols-3">
            <TextField label="Base price (₹)" inputMode="decimal" value={v.base_price} onChange={(x) => set('base_price', x.target.value)} error={e('base_price')} hint="Optional" />
            <TextField label="Default partner %" inputMode="decimal" value={v.default_partner_pct} onChange={(x) => set('default_partner_pct', x.target.value)} error={e('default_partner_pct')} hint="Optional" />
            <TextField label="Sort order" inputMode="numeric" value={v.sort_order} onChange={(x) => set('sort_order', x.target.value)} error={e('sort_order')} hint="Optional" />
          </div>
        </form>
      </Modal>

      <AsyncConfirm open={!!pending} onClose={() => setPending(null)} title={pending?.is_active ? 'Deactivate this service?' : 'Activate this service?'} confirmLabel={pending?.is_active ? 'Deactivate' : 'Activate'}
        message={pending?.is_active ? 'Partners will no longer be able to pick it for new leads. Existing records keep it.' : 'Partners will be able to pick it for new leads.'}
        onConfirm={async () => { if (pending) { await toggle.mutateAsync({ id: pending.id, active: !pending.is_active }); toast.success('Service updated.'); } }} />
    </>
  );
}
