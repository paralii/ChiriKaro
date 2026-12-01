import { TextButton } from '@components/atoms/TextLink';
import { DetailList } from '@components/molecules/DetailList';
import { DocumentList } from '@components/molecules/DocumentList';
import { SectionHeading } from '@components/molecules/SectionHeading';
import type { DoctorOnboardingProfile } from '@shared/types';

export function DoctorReviewDetail({ profile, onClose, onOpenDocument }: {
  profile: DoctorOnboardingProfile;
  onClose: () => void;
  onOpenDocument: (type: string) => void;
}) {
  return (
    <section className="mt-4 border-t border-border">
      <SectionHeading as="h3" title={`${profile.firstName} ${profile.lastName}`}
        description={profile.professionalTitle ?? 'Professional title not provided'}
        action={<TextButton onClick={onClose}>Close</TextButton>} />
      <SectionHeading as="h3" title="Personal information" className="border-t" />
      <DetailList items={[
        ['Name', `${profile.firstName} ${profile.lastName}`],
        ['Gender', profile.gender?.replaceAll('_', ' ') ?? null],
        ['Date of birth', profile.dateOfBirth?.slice(0, 10) ?? null],
      ]} />
      <SectionHeading as="h3" title="Professional and education details" className="border-t" />
      <DetailList items={[
        ['Professional title', profile.professionalTitle],
        ['Qualifications', profile.qualifications.join(', ') || null],
        ['Experience', profile.yearsOfExperience],
        ['Registration', profile.registrationNumber],
        ['Authority', profile.registrationAuthority],
        ['Specializations', profile.specializations.join(', ') || null],
        ['Procedures', profile.procedures.join(', ') || null],
      ]} />
      <SectionHeading as="h3" title="Working hours and availability" className="border-t" />
      <DetailList items={[
        ...profile.workingHours.map((hour) => [hour.day, hour.isOpen ? `${hour.startTime}–${hour.endTime}` : 'Closed'] as [string, string]),
        ['Verification status', profile.onboardingStatus.replaceAll('_', ' ')],
      ]} />
      <SectionHeading as="h3" title="Uploaded verification documents" className="border-t" />
      <div className="pb-2.5"><DocumentList openLabel="Open" onOpen={onOpenDocument} items={profile.documents.map((document) => ({ key: document.documentType, label: document.documentType.replaceAll('_', ' '), status: document.status }))} /></div>
    </section>
  );
}
