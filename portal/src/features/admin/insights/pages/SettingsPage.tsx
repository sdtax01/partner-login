import { useState } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TextField, Textarea } from '@/components/ui/FormField';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { useAdminAccess } from '../../AdminContext';
import { useSaveSetting, useSettings } from '../api';
import { QBlock, NoAccess, Switch } from '../parts';
import { SETTING_SPECS, sameSettingValue, settingSpec, settingToInput, validateSetting, type SettingSpec } from '../logic';
import type { SettingRow } from '../types';

function SettingItem({ spec, row }: { spec: SettingSpec; row: SettingRow }) {
  const save = useSaveSetting();
  const toast = useToast();
  const [raw, setRaw] = useState(() => settingToInput(spec, row.value));
  const [shown, setShown] = useState(false);
  const res = spec.kind === 'bool' ? ({ ok: true, value: raw === 'true' } as const) : validateSetting(spec, raw);
  const dirty = res.ok && !sameSettingValue(res.value, row.value);
  const apply = (value: unknown) => save.mutate({ key: spec.key, value }, { onSuccess: () => toast.success(`${spec.label} saved.`), onError: (e) => toast.error(errorMessage(e)) });
  const submit = () => { setShown(true); if (res.ok && dirty) apply(res.value); };
  return (
    <li className="space-y-2 py-4">
      <div>
        <p className="font-semibold">{spec.label}</p>
        <p className="text-sm text-ink-muted">{spec.help}</p>
        <p className="text-xs text-ink-muted">Last changed {formatDateTime(row.updated_at)} · changes are recorded in the audit log</p>
      </div>
      {spec.kind === 'bool' ? (
        <Switch label={spec.label} checked={row.value === true} busy={save.isPending} onChange={(v) => apply(v)} />
      ) : (
        <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            {spec.kind === 'origins'
              ? <><label htmlFor={`s-${spec.key}`} className="mb-1 block text-sm font-semibold">One origin per line</label><Textarea id={`s-${spec.key}`} rows={4} value={raw} onChange={(e) => setRaw(e.target.value)} invalid={shown && !res.ok} /></>
              : <TextField label={spec.unit ? `Value (${spec.unit})` : 'Value'} inputMode="decimal" value={raw} onChange={(e) => setRaw(e.target.value)} error={shown && !res.ok ? res.error : undefined} />}
            {spec.kind === 'origins' && shown && !res.ok && <p role="alert" className="mt-1 text-sm font-medium text-danger-700">{res.error}</p>}
          </div>
          <Button type="submit" loading={save.isPending} disabled={!dirty}>Save</Button>
        </form>
      )}
    </li>
  );
}

export default function SettingsPage() {
  const { isSuperAdmin } = useAdminAccess();
  const q = useSettings();
  if (!isSuperAdmin) return <NoAccess>Only a super admin can change system settings.</NoAccess>;
  return (
    <>
      <PageHeader title="Settings" description="Operational thresholds used by automation, commissions and analytics. Commission percentages are not set here: they come from each partner's agreement." />
      <Card><div className="p-4 sm:p-5">
        <QBlock query={q} label="settings" isEmpty={(d) => d.length === 0}>
          {(rows) => {
            const byKey = new Map(rows.map((r) => [r.key, r]));
            const known = SETTING_SPECS.filter((s) => byKey.has(s.key));
            const unknown = rows.filter((r) => !settingSpec(r.key));
            return (
              <>
                <ul className="divide-y divide-line/70">{known.map((s) => <SettingItem key={`${s.key}:${JSON.stringify(byKey.get(s.key)!.value)}`} spec={s} row={byKey.get(s.key)!} />)}</ul>
                {unknown.length > 0 && <p className="mt-4 text-sm text-ink-muted">{unknown.length} other setting(s) exist in the database and are managed outside this screen.</p>}
              </>
            );
          }}
        </QBlock>
      </div></Card>
    </>
  );
}
