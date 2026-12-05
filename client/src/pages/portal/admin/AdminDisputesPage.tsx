import { Card } from '@/components/atoms/Card';
import { EmptyState } from '@/components/molecules/EmptyState';
import { SectionHeading } from '@/components/molecules/SectionHeading';

export default function AdminDisputesPage() {
  return <Card className="overflow-hidden">
    <SectionHeading title="Disputes" description="A future workspace for reviewing payment disputes, linked evidence, and resolution status." />
    <EmptyState>Dispute tracking is not available yet. The app does not currently have dispute records or submission and review APIs.</EmptyState>
  </Card>;
}
