import { toDisplayWorkingHours } from '@/shared/utils/doctor';
import type { ClinicDoctorSchedule } from '@/shared/types';

export function ClinicDoctorWorkingHours({ doctors }: {
  doctors: ClinicDoctorSchedule[];
}) {
  if (!doctors.length) return <p className="px-4 pb-5 text-sm text-text-muted sm:px-5">No doctor profiles are linked to this clinic yet.</p>;

  return (
    <div className="grid gap-4 px-4 pb-5 sm:px-5">
      {doctors.map((doctor) => (
        <div key={doctor.doctorId} className="rounded-lg border border-border bg-surface-elevated">
          <div className="px-4 pt-4 sm:px-5">
            <p className="m-0 text-base font-semibold text-text-primary">{doctor.firstName} {doctor.lastName}</p>
            <p className="m-0 mt-1 text-sm text-text-muted">{doctor.verificationStatus.replaceAll('_', ' ')}</p>
          </div>
          <div className="grid gap-2 px-4 pb-4 sm:grid-cols-2 sm:px-5">{toDisplayWorkingHours(doctor.workingHours).filter((hour) => hour.isOpen).map((hour) => <p key={hour.day} className="m-0 rounded border border-border px-3 py-2 text-sm"><strong>{hour.day}</strong> · {hour.startTime}–{hour.endTime}</p>)}</div>
        </div>
      ))}
    </div>
  );
}
