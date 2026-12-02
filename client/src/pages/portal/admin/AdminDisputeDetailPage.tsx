import { Link, useParams } from 'react-router-dom';
import { Card } from '@/components/atoms/Card';
import { EmptyState } from '@/components/molecules/EmptyState';
import { SectionHeading } from '@/components/molecules/SectionHeading';

export default function AdminDisputeDetailPage() {
  const { disputeId } = useParams();
  return <Card className="overflow-hidden">
    <SectionHeading title="Dispute details" description={disputeId ? `Dispute ${disputeId}` : undefined} />
    <EmptyState>This dispute cannot be loaded because dispute records and detail APIs are not available yet.</EmptyState>
    <div className="px-4 pb-4"><Link to="/app/disputes" className="inline-flex min-h-10 items-center rounded-ui border border-border-strong px-3 text-sm font-semibold text-primary-hover">Back to disputes</Link></div>
  </Card>;
}
