import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { StatusPill } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextareaField } from '@/components/ui/FormField';
import { useToast } from '@/components/ui/Toast';
import { formatDate, formatDateTime, formatMobile } from '@/lib/format';
import type { Tone } from '@/lib/constants';
import { useAdminAccess } from '../AdminContext';
import { useApplications, useApproveApplication, useRejectApplication } from '../api';
import { countApplications, filterApplications, type ApplicationFilter } from '../logic';
import type { ApplicationStatus, PartnerApplication } from '../types';
import { AsyncConfirm, DetailRow, ReasonDialog, SearchBox, SectionTitle } from '../parts';

const TONE: Record<ApplicationStatus, Tone> = { pending: 'warning', approved: 'success', rejected: 'danger' };
const LABEL: Record<ApplicationStatus, string> = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };

export default function ApplicationsPage() {
  const nav = useNavigate();
  const { applicationId } = useParams();
  const q = useApplications();
  const [status, setStatus] = useState<ApplicationFilter['status']>('pending');
  const [text, setText] = useState('');
  const rows = q.data;
  const counts = useMemo(() => countApplications(rows ?? []), [rows]);
  const filtered = useMemo(() => filterApplications(rows ?? [], { status, q: text }), [rows, status, text]);
  const selected = rows?.find((a) => a.id === applicationId) ?? null;

  const cols: Column<PartnerApplication>[] = [
    { key: 'name', header: 'Applicant', primary: true, cell: (a) => <><span className="font-medium">{a.full_name}</span><span className="block text-xs text-ink-muted">{a.application_code}</span></>, sortValue: (a) => a.full_name },
    { key: 'city', header: 'City', cell: (a) => a.city, sortValue: (a) => a.city },
    { key: 'mobile', header: 'Mobile', hideOnMobile: true, cell: (a) => formatMobile(a.mobile) },
    { key: 'applied', header: 'Applied', cell: (a) => formatDate(a.created_at), sortValue: (a) => a.created_at },
    { key: 'status', header: 'Status', cell: (a) => <StatusPill label={LABEL[a.status]} tone={TONE[a.status]} />, sortValue: (a) => a.status },
  ];

  return (
    <>
      <PageHeader title="Partner applications" description="Review people who applied to join the partner network." />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs label="Application status" value={status} onChange={(v) => setStatus(v as ApplicationFilter['status'])}
          tabs={(['pending', 'approved', 'rejected', 'all'] as const).map((s) => ({ id: s, label: s === 'all' ? 'All' : LABEL[s], count: rows ? counts[s] : undefined }))} />
        <SearchBox value={text} onChange={setText} label="Search applications" placeholder="Name, code, email, city or mobile" />
      </div>
      <Card>
        <div className="p-2 sm:p-4">
          <DataTable label="Applications" columns={cols} rows={rows ? filtered : undefined} rowKey={(a) => a.id} loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}
            onRowActivate={(a) => nav(`/admin/applications/${a.id}`)} initialSort={{ key: 'applied', dir: 'desc' }}
            emptyTitle={rows && rows.length > 0 ? 'No applications match' : 'No applications yet'}
            emptyDescription={rows && rows.length > 0 ? 'Try another status or search term.' : 'New partner applications from the website will appear here.'} />
        </div>
      </Card>
      <ApplicationDrawer id={applicationId ?? null} app={selected} loading={q.isPending} onClose={() => nav('/admin/applications')} />
    </>
  );
}

function ApplicationDrawer({ id, app, loading, onClose }: { id: string | null; app: PartnerApplication | null; loading: boolean; onClose: () => void }) {
  const { isSuperAdmin } = useAdminAccess();
  const toast = useToast();
  const approve = useApproveApplication();
  const reject = useRejectApplication();
  const [dlg, setDlg] = useState<'approve' | 'reject' | null>(null);
  const [note, setNote] = useState('');

  return (
    <Modal open={!!id} onClose={onClose} variant="drawer" title={app?.full_name ?? 'Application'} description={app?.application_code}>
      {loading ? <div aria-busy="true" className="space-y-3"><Skeleton className="h-6" /><Skeleton className="h-40" /><span role="status" className="sr-only">Loading application</span></div>
        : !app ? <EmptyState title="Application not found" description="It may have been removed, or you may not have access." />
        : (
          <div className="space-y-6">
            <div className="flex items-center gap-2"><StatusPill label={LABEL[app.status]} tone={TONE[app.status]} /><span className="text-xs text-ink-muted">Applied {formatDateTime(app.created_at)}</span></div>
            <section aria-labelledby="ap-contact"><SectionTitle id="ap-contact">Contact</SectionTitle>
              <dl><DetailRow label="Mobile">{formatMobile(app.mobile)}</DetailRow><DetailRow label="Email">{app.email}</DetailRow><DetailRow label="City">{app.city}</DetailRow>
                <DetailRow label="Prefers">{app.preferred_comm}</DetailRow></dl></section>
            <section aria-labelledby="ap-bg"><SectionTitle id="ap-bg">Background</SectionTitle>
              <dl><DetailRow label="Occupation">{app.occupation}</DetailRow><DetailRow label="Professional">{app.professional_background}</DetailRow>
                <DetailRow label="Experience">{app.business_experience}</DetailRow><DetailRow label="Capacity">{app.expected_capacity}</DetailRow><DetailRow label="Motivation">{app.motivation}</DetailRow></dl></section>
            <section aria-labelledby="ap-consent"><SectionTitle id="ap-consent">Consent</SectionTitle>
              <dl><DetailRow label="Terms">{app.terms_accepted ? `Accepted (${app.terms_version})` : 'Not accepted'}</DetailRow><DetailRow label="Privacy">{app.privacy_accepted ? 'Accepted' : 'Not accepted'}</DetailRow></dl></section>
            {app.status !== 'pending' && (
              <section aria-labelledby="ap-review"><SectionTitle id="ap-review">Review</SectionTitle>
                <dl><DetailRow label="Reviewed">{app.reviewed_at ? formatDateTime(app.reviewed_at) : null}</DetailRow><DetailRow label="Note">{app.review_note}</DetailRow></dl></section>
            )}
            {app.status === 'pending' && (
              <div className="flex flex-col gap-2 border-t border-line pt-4 sm:flex-row">
                {isSuperAdmin
                  ? <Button icon={<CheckCircle2 className="h-4 w-4" aria-hidden />} onClick={() => { setNote(''); setDlg('approve'); }}>Approve and create login</Button>
                  : <p className="text-sm text-ink-muted sm:flex-1">Approval is done by a super admin.</p>}
                <Button variant="danger" icon={<XCircle className="h-4 w-4" aria-hidden />} onClick={() => setDlg('reject')}>Reject</Button>
              </div>
            )}
            <AsyncConfirm open={dlg === 'approve'} title="Approve this application?" confirmLabel="Approve" onClose={() => setDlg(null)}
              message={`This creates a partner login for ${app.email} and sends them an invitation. It cannot be undone from here.`}
              onConfirm={async () => { const r = await approve.mutateAsync({ id: app.id, note }); toast.success(r.already ? 'This application was already approved.' : 'Application approved. The partner has been invited.'); }}>
              <TextareaField label="Note (optional)" rows={2} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
            </AsyncConfirm>
            <ReasonDialog open={dlg === 'reject'} title="Reject this application?" description={`${app.full_name} will not be given a login.`} label="Reason for rejection" confirmLabel="Reject application" danger
              onClose={() => setDlg(null)} onConfirm={async (reason) => { await reject.mutateAsync({ id: app.id, note: reason }); toast.success('Application rejected.'); }} />
          </div>
        )}
    </Modal>
  );
}
