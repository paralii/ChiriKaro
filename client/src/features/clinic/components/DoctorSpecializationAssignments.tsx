import { Badge } from '@/components/atoms/Badge';
import type { ClinicDoctorSpecialization } from '@/shared/types';

const keyOf = (value: string) => value.trim().toLocaleLowerCase();

function DoctorAssignmentRow({ doctor }: {
  doctor: ClinicDoctorSpecialization;
}) {
  return (
    <div className="grid gap-4 border-b border-border py-4 last:border-b-0">
      <div>
        <p className="m-0 text-sm font-semibold text-text-primary">{doctor.firstName} {doctor.lastName}</p>
        <p className="m-0 mt-1 text-sm text-text-muted">{doctor.verificationStatus.replaceAll('_', ' ')}</p>
      </div>
      <div className="flex flex-wrap gap-2">{doctor.specializations.length ? doctor.specializations.map((specialization) => <Badge key={keyOf(specialization)} tone="pill">{specialization}</Badge>) : <span className="text-sm text-text-muted">No specializations listed.</span>}</div>
    </div>
  );
}

export function DoctorSpecializationAssignments({ doctors }: {
  doctors: ClinicDoctorSpecialization[];
}) {
  if (!doctors.length) return <p className="px-4 pb-5 text-sm text-text-muted sm:px-5">No doctor profiles are linked to this clinic yet.</p>;
  return (
    <div className="px-4 pb-2 sm:px-5">
      <p className="m-0 text-sm leading-relaxed text-text-secondary">Doctor specializations are read-only here and are managed by each doctor during onboarding.</p>
      {doctors.map((doctor) => <DoctorAssignmentRow key={doctor.doctorId} doctor={doctor} />)}
    </div>
  );
}
