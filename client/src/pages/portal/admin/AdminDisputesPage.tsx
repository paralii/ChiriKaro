import { Card } from '@/components/atoms/Card';
import { EmptyState } from '@/components/molecules/EmptyState';
import { SectionHeading } from '@/components/molecules/SectionHeading';

export default function AdminDisputesPage() {
  return <Card className="overflow-hidden">
    <SectionHeading title="Disputes" description="Review patient disputes and linked payment evidence." />
    <EmptyState>No dispute records are available yet. Dispute submission and review APIs have not been implemented.</EmptyState>
  </Card>;
}
