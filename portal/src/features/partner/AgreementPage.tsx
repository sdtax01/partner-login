import { useMemo } from 'react';
import { FileText, Info } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { AGREEMENT_DISCLAIMER, COMPANY } from '@/lib/constants';
import { formatDate, istDateKey } from '@/lib/format';
import { groupAgreements, rateLabel, type AgreementPhase } from '@/lib/agreement';
import type { PartnerAgreement } from '@/lib/types';
import { useAgreements } from './api';
import { QueryView } from './parts';

const PHASES: Array<{ id: AgreementPhase; title: string; tone: 'success' | 'info' | 'neutral' }> = [
  { id: 'active', title: 'Active', tone: 'success' },
  { id: 'upcoming', title: 'Upcoming', tone: 'info' },
  { id: 'ended', title: 'Ended', tone: 'neutral' },
];

export default function AgreementPage() {
  const q = useAgreements();
  const groups = useMemo(() => groupAgreements(q.data ?? [], istDateKey()), [q.data]);

  return (
    <>
      <PageHeader title="My Agreement" description="The commercial terms recorded for you. This page is read-only; changes are made only by Shree Digitax." />
      <div role="note" className="mb-6 flex gap-3 rounded-xl border border-info-600/30 bg-info-50 px-4 py-3 text-sm text-info-700">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <p>The signed partner agreement prevails over anything shown here. {AGREEMENT_DISCLAIMER} Questions? Write to <a className="font-semibold underline" href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>.</p>
      </div>
      <QueryView query={q} label="your agreement" isEmpty={(d) => d.length === 0}
        empty={<Card><EmptyState icon={<FileText className="h-6 w-6" aria-hidden />} title="No agreement terms recorded yet" description="Shree Digitax has not recorded commission terms for your account yet. Please contact us if you expected to see them here." /></Card>}>
        {() => (
          <div className="space-y-8">
            {PHASES.filter((p) => groups[p.id].length > 0).map((p) => (
              <section key={p.id} aria-labelledby={`ag-${p.id}`}>
                <h2 id={`ag-${p.id}`} className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">{p.title} ({groups[p.id].length})</h2>
                <ul className="grid gap-3 md:grid-cols-2">
                  {groups[p.id].map((a) => <AgreementCard key={a.id} a={a} label={p.title} tone={p.tone} />)}
                </ul>
              </section>
            ))}
          </div>
        )}
      </QueryView>
    </>
  );
}

function AgreementCard({ a, label, tone }: { a: PartnerAgreement; label: string; tone: 'success' | 'info' | 'neutral' }) {
  const rate = rateLabel(a);
  const deductions = (a.deductions ?? []).map((d) => d.label || d.type).filter(Boolean);
  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-serif text-lg font-semibold">{a.service?.name ?? 'All services'}</h3>
        <Badge tone={tone}>{label}</Badge>
      </div>
      <p className="mt-2 font-serif text-2xl font-semibold text-navy-900">{rate || 'Rate not recorded'}</p>
      <dl className="mt-3 space-y-2 text-sm">
        <div><dt className="font-semibold text-ink-muted">Effective</dt><dd>{formatDate(a.effective_from)} to {a.effective_to ? formatDate(a.effective_to) : 'until further notice'}</dd></div>
        {a.eligibility_conditions && <div><dt className="font-semibold text-ink-muted">Eligibility conditions</dt><dd className="whitespace-pre-wrap">{a.eligibility_conditions}</dd></div>}
        {deductions.length > 0 && <div><dt className="font-semibold text-ink-muted">Deductions</dt><dd>{deductions.join(', ')}</dd></div>}
        {a.special_terms && <div><dt className="font-semibold text-ink-muted">Special terms</dt><dd className="whitespace-pre-wrap">{a.special_terms}</dd></div>}
      </dl>
    </li>
  );
}
