import { Card } from '@/components/atoms/Card';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import type { PatientAppointment } from '@/shared/types';

type ClinicContact = { address: string | null; city: string | null; state: string | null; pincode: string | null; phone: string | null };

export function PatientAppointmentClinicCard({ appointment, clinicContact }: { appointment: PatientAppointment; clinicContact: ClinicContact | null }) {
  const address = clinicContact ? [clinicContact.address, clinicContact.city, clinicContact.state, clinicContact.pincode].filter(Boolean).join(', ') : '';
  return <Card className="mt-0 overflow-hidden"><SectionHeading title="Clinic & preparation" description="Clinic contact details and reminders for your visit." />
    <div className="grid gap-5 p-4 sm:p-5"><section><h3 className="m-0 text-sm font-semibold text-text-primary">Clinic details</h3>{clinicContact ? <div className="mt-2 grid gap-1 text-sm text-text-secondary">{[clinicContact.address, [clinicContact.city, clinicContact.state, clinicContact.pincode].filter(Boolean).join(', ')].filter(Boolean).map((line, index) => <p key={index} className="m-0">{line}</p>)}{clinicContact.phone ? <a className="font-semibold text-primary-hover underline-offset-4 hover:underline" href={`tel:${clinicContact.phone}`}>{clinicContact.phone}</a> : null}{!clinicContact.address && !clinicContact.city && !clinicContact.state && !clinicContact.pincode && !clinicContact.phone ? <p className="m-0">Contact details are not available.</p> : null}</div> : <p className="mb-0 mt-2 text-sm text-text-muted">Clinic contact details are unavailable right now.</p>}{address ? <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold text-primary-hover underline-offset-4 hover:underline">Get directions</a> : null}</section>
      <section><h3 className="m-0 text-sm font-semibold text-text-primary">Before you visit</h3><ul className="mb-0 mt-2 grid list-disc gap-2 pl-5 text-sm text-text-secondary"><li>Plan to arrive 10–15 minutes early for check-in.</li><li>Bring a photo ID and any relevant dental or medical records, X-rays, or referral documents.</li><li>Keep your appointment reference handy: <span className="font-medium text-text-primary">{appointment.reference}</span>.</li><li>If you need to change your plans, use the appointment actions or contact the clinic.</li></ul></section>
    </div>
  </Card>;
}
