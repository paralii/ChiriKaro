import { Link } from 'react-router-dom';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { DetailList } from '@/components/molecules/DetailList';
import { MetricCard, MetricGrid } from '@/components/molecules/MetricCard';
import { Notices } from '@/components/molecules/Notices';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { WelcomeBand } from '@/components/molecules/WelcomeBand';
import { Notice } from '@/components/atoms/Notice';
import { useAppSelector } from '@/store/hooks';
import { useAnalytics } from '@/features/dashboard/services/useAnalytics';
import { AnalyticsPanel } from '@/components/molecules/AnalyticsPanel';

export default function ClinicDashboardPage() {
  const user = useAppSelector((s) => s.auth.user)!;
  const { current: clinic, dashboard, busy, error } = useAppSelector((s) => s.clinic);
  const pending = clinic?.status !== 'APPROVED';
  const analytics = useAnalytics('CLINIC_ADMIN');
  return (
    <>
      <Notices error={error} />
      {pending && clinic ? <Notice tone="warning" className="mb-5">
        <strong>{clinic.setupStatus === 'PENDING_VERIFICATION' ? 'Your clinic is awaiting review' : clinic.setupStatus === 'REJECTED' ? 'Clinic setup needs changes' : 'Clinic setup is incomplete'}</strong>
        <p className="mb-0">{clinic.setupStatus === 'PENDING_VERIFICATION' ? 'Your submitted details and documents are waiting for a super admin to review. Clinic access will be activated after approval.' : clinic.setupStatus === 'REJECTED' ? 'Update the requested clinic information and submit it again. A super admin must approve the updated details before activation.' : 'Complete your clinic details and upload verification documents, then submit them for super admin review.'}</p>
        {clinic.setupStatus !== 'PENDING_VERIFICATION' ? <Link className="mt-2 inline-flex min-h-9 items-center rounded-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus" to="/clinic/setup">{clinic.setupStatus === 'REJECTED' ? 'Update clinic setup' : 'Continue clinic setup'}</Link> : null}
      </Notice> : null}
      <WelcomeBand pill={clinic?.status ?? (busy ? 'LOADING' : 'CLINIC')} title={clinic?.name ?? 'Your clinic workspace'} description={clinic?.status === 'APPROVED' ? 'Your verified clinic workspace, team activity and performance.' : 'Complete clinic setup and keep your account information up to date.'}
        action={<Link to="/clinic/profile"><Button variant="secondary" tabIndex={-1}>Edit clinic profile</Button></Link>} />
      {clinic?.status === 'APPROVED' ? <MetricGrid cols={3}>
        <MetricCard word label="Clinic status" value="Verified" note="Approved and active" />
        <MetricCard label="Doctors" value={dashboard?.totalDoctors ?? (busy ? '…' : 0)} note="Doctors in your clinic" />
        <MetricCard label="Staff" value={dashboard?.totalStaff ?? (busy ? '…' : 0)} note="Staff in your clinic" />
      </MetricGrid> : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <Card className="overflow-hidden">
          <SectionHeading title="Clinic profile" description="Core details for your verified clinic." action={<Link to="/clinic/profile" className="text-sm font-semibold text-primary-hover">Edit profile</Link>} />
          <DetailList items={[['Clinic', clinic?.name ?? (busy ? 'Loading...' : 'Not available')], ['Owner', clinic?.ownerName ?? user.name], ['Contact email', clinic?.contactEmail ?? user.email], ['Phone', clinic?.phone ?? 'Not provided'], ['Address', clinic?.address ?? 'Not provided']]} />
        </Card>
        <Card className="mt-0 overflow-hidden"><SectionHeading title="Workspace" description="Common clinic tasks" /><nav className="grid gap-2 p-4 text-sm font-semibold"><Link to="/clinic/review-doctors">Doctor verification</Link><Link to="/clinic/doctors">Manage doctors</Link><Link to="/clinic/queue">Clinic queue</Link><Link to="/clinic/billing">Billing</Link></nav></Card>
      </div>
      {clinic?.status === 'APPROVED' && analytics.error ? <Notices error={analytics.error} /> : null}
      {clinic?.status === 'APPROVED' ? <AnalyticsPanel {...analytics} mode="clinic" /> : null}
    </>
  );
}
