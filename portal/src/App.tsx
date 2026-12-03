import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/auth/AuthProvider';
import { HomeRedirect, PublicOnly, RequireRole } from '@/auth/guards';
import { AuthLinkRedirect, ForgotPasswordPage, LoginPage, SetPasswordPage } from '@/auth/pages';
import { ConfigErrorScreen, FullPageSpinner, NotFoundScreen } from '@/auth/screens';
import { ToastProvider } from '@/components/ui/Toast';
import { configProblems } from '@/lib/supabase';
import { createQueryClient } from '@/lib/queryClient';
import { PartnerLayout } from '@/features/partner/PartnerLayout';
import { AdminLayout } from '@/features/admin/AdminLayout';
import { RequirePermission } from '@/features/admin/RequirePermission';
import { adminModules } from '@/features/admin/modules';

const Dashboard = lazy(() => import('@/features/partner/DashboardPage'));
const Clients = lazy(() => import('@/features/partner/ClientsPage'));
const Leads = lazy(() => import('@/features/partner/LeadsPage'));
const FollowUps = lazy(() => import('@/features/partner/FollowUpsPage'));
const WhatsApp = lazy(() => import('@/features/partner/WhatsAppPage'));
const Feedback = lazy(() => import('@/features/partner/FeedbackPage'));
const Revenue = lazy(() => import('@/features/partner/RevenuePage'));
const Statements = lazy(() => import('@/features/partner/StatementsPage'));
const Notifications = lazy(() => import('@/features/partner/NotificationsPage'));
const Agreement = lazy(() => import('@/features/partner/AgreementPage'));
const Profile = lazy(() => import('@/features/partner/ProfilePage'));
const Help = lazy(() => import('@/features/partner/HelpPage'));

const queryClient = createQueryClient();
const page = (el: JSX.Element) => <Suspense fallback={<div role="status" className="py-16 text-center text-sm text-ink-muted">Loading…</div>}>{el}</Suspense>;

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/forgot-password" element={<PublicOnly><ForgotPasswordPage /></PublicOnly>} />
      <Route path="/set-password" element={<SetPasswordPage />} />
      <Route path="/reset-password" element={<Navigate to="/set-password" replace />} />
      <Route path="/" element={<HomeRedirect />} />

      <Route element={<RequireRole allow={['partner']} />}>
        <Route path="/partner" element={<PartnerLayout />}>
          <Route index element={page(<Dashboard />)} />
          <Route path="clients" element={page(<Clients />)} />
          <Route path="clients/:clientId" element={page(<Clients />)} />
          <Route path="leads" element={page(<Leads />)} />
          <Route path="followups" element={page(<FollowUps />)} />
          <Route path="whatsapp" element={page(<WhatsApp />)} />
          <Route path="feedback" element={page(<Feedback />)} />
          <Route path="revenue" element={page(<Revenue />)} />
          <Route path="statements" element={page(<Statements />)} />
          <Route path="notifications" element={page(<Notifications />)} />
          <Route path="agreement" element={page(<Agreement />)} />
          <Route path="profile" element={page(<Profile />)} />
          <Route path="help" element={page(<Help />)} />
          <Route path="*" element={<NotFoundScreen />} />
        </Route>
      </Route>

      <Route element={<RequireRole allow={['staff', 'super_admin']} />}>
        <Route path="/admin" element={<AdminLayout />}>
          {adminModules.flatMap((m) => [m.path, ...(m.extraPaths ?? [])].map((path) => {
            const Page = m.component;
            const el = page(<RequirePermission permission={m.permission}><Page /></RequirePermission>);
            return path === '' ? <Route key={m.id} index element={el} /> : <Route key={`${m.id}:${path}`} path={path} element={el} />;
          }))}
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundScreen />} />
    </Routes>
  );
}

export default function App() {
  if (configProblems.length) return <ConfigErrorScreen problems={configProblems} />;
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <AuthProvider>
            <AuthLinkRedirect />
            <Suspense fallback={<FullPageSpinner />}><AppRoutes /></Suspense>
          </AuthProvider>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}
