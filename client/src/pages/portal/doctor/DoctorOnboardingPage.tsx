import { useEffect, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Notice } from '@/components/atoms/Notice';
import { Notices } from '@/components/molecules/Notices';
import { AnalyticsPanel } from '@/components/molecules/AnalyticsPanel';
import { useAnalytics } from '@/features/dashboard/services/useAnalytics';
import { SectionHeading } from '@/components/molecules/SectionHeading';
import { DetailList } from '@/components/molecules/DetailList';
import { DocumentList } from '@/components/molecules/DocumentList';
import { StepTabs } from '@/components/molecules/StepTabs';
import { DoctorBasicForm } from '@/features/doctor/components/DoctorBasicForm';
import { DoctorProfessionalForm } from '@/features/doctor/components/DoctorProfessionalForm';
import { DoctorPracticeForm } from '@/features/doctor/components/DoctorPracticeForm';
import { DocumentUploader } from '@/features/doctor/components/DocumentUploader';
import { WorkingHoursForm } from '@/features/clinic/components/WorkingHoursForm';
import { defaultHours } from '@/shared/constants/schedule';
import { useAction } from '@/shared/hooks/useAction';
import { doctorService } from '@/features/doctor/services/doctorService';
import { openSignedUrl } from '@/services/storageService';
import { emptyDoctorOnboardingProfile, findInvalidHours, findResumeStep, hasCompleteDoctorHours, toDisplayWorkingHours, toDoctorWorkingHours } from '@/shared/utils/doctor';
import type { DoctorOnboardingProfile, DoctorOnboardingStep, WorkingHour } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setUser } from '@/features/auth/store/authSlice';
import { ProfilePictureControl } from '@/features/auth/components/ProfilePictureControl';
import { profileAvatarService } from '@/features/auth/services/profileAvatarService';

const steps = ['Basic information', 'Professional details', 'Practice details', 'Working hours', 'Documents', 'Review'];
const docTypes = ['Professional license', 'Qualification certificate', 'Identity document', 'Additional certificate'];
const weekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function clinicScheduleAsDisplayHours(clinicHours: WorkingHour[]): WorkingHour[] {
  return weekDays.map((day) => {
    const clinicHour = clinicHours.find((hour) =>
      typeof hour?.day === 'string' && hour.day.trim().toUpperCase() === day.toUpperCase()
    );
    return {
      day,
      isOpen: Boolean(clinicHour?.isOpen),
      startTime: clinicHour?.startTime ?? '09:00',
      endTime: clinicHour?.endTime ?? '17:00',
    };
  });
}

export default function DoctorOnboardingPage() {
  const user = useAppSelector((state) => state.auth.user)!;
  const dispatch = useAppDispatch();
  const [profile, setProfile] = useState<DoctorOnboardingProfile | null>(null);
  const analytics = useAnalytics('DOCTOR', profile?.onboardingStatus === 'VERIFIED');
  const [clinicSpecializations, setClinicSpecializations] = useState<string[]>([]);
  const [clinicWorkingHours, setClinicWorkingHours] = useState<WorkingHour[]>([]);
  const [step, setStep] = useState(0);
  const { busy, error, message, setError, run } = useAction();
  const avatarAction = useAction();
  const locked = profile?.onboardingStatus === 'PENDING_VERIFICATION' || profile?.onboardingStatus === 'VERIFIED';

  useEffect(() => {
    void run(async () => {
      const result = await doctorService.getOnboarding();
      setClinicSpecializations(result.clinicSpecializations ?? []);
      setClinicWorkingHours(result.clinicWorkingHours ?? []);
      if (result.profile) {
        const loaded = {
          ...result.profile,
          dateOfBirth: result.profile.dateOfBirth?.slice(0, 10) ?? null,
          onboardingStatus: result.onboardingStatus,
        workingHours: Array.isArray(result.profile.workingHours) ? result.profile.workingHours : [],
          qualifications: Array.isArray(result.profile.qualifications) ? result.profile.qualifications : [],
          specializations: Array.isArray(result.profile.specializations) ? result.profile.specializations : [],
          procedures: Array.isArray(result.profile.procedures) ? result.profile.procedures : [],
          documents: Array.isArray(result.profile.documents) ? result.profile.documents : [],
        };
        setProfile(loaded);
        setStep(findResumeStep(loaded));
      } else {
        const [firstName = '', ...lastName] = user.name.trim().split(/\s+/);
        setProfile({ ...emptyDoctorOnboardingProfile, firstName, lastName: lastName.join(' ') });
        setStep(0);
      }
    }, { fallback: 'Could not load your doctor onboarding.' });
  }, [run, user.name]);

  const applyResponse = (result: Awaited<ReturnType<typeof doctorService.updateOnboarding>>) => {
    setClinicSpecializations(result.clinicSpecializations ?? []);
    setClinicWorkingHours(result.clinicWorkingHours ?? []);
    if (!result.profile) throw new Error('Doctor onboarding profile was not returned.');
    const updated = {
      ...result.profile,
      onboardingStatus: result.onboardingStatus,
      dateOfBirth: result.profile.dateOfBirth?.slice(0, 10) ?? null,
      workingHours: Array.isArray(result.profile.workingHours) ? result.profile.workingHours : [],
      qualifications: Array.isArray(result.profile.qualifications) ? result.profile.qualifications : [],
      specializations: Array.isArray(result.profile.specializations) ? result.profile.specializations : [],
      procedures: Array.isArray(result.profile.procedures) ? result.profile.procedures : [],
      documents: Array.isArray(result.profile.documents) ? result.profile.documents : [],
    };
    setProfile(updated);
    return updated;
  };

  const saveStep = (kind: DoctorOnboardingStep, values: unknown, next: number) =>
    void run(async () => {
      const updated = applyResponse(await doctorService.updateOnboarding(kind, values));
      setStep(next);
      return updated;
    }, { success: 'Onboarding details saved.', fallback: 'Could not save onboarding details.' });

  const saveBasic = (values: Pick<DoctorOnboardingProfile, 'firstName' | 'lastName' | 'gender' | 'dateOfBirth'>) =>
    saveStep('basic', { ...values, firstName: values.firstName.trim(), lastName: values.lastName.trim() }, 1);

  const saveProfessional = (values: Pick<DoctorOnboardingProfile, 'professionalTitle' | 'qualifications' | 'yearsOfExperience' | 'registrationNumber' | 'registrationAuthority'>) => {
    if (!values.qualifications.length) return setError('Add at least one qualification.');
    void run(async () => {
      const updated = applyResponse(await doctorService.updateOnboarding('professional', {
        ...values,
        professionalTitle: values.professionalTitle?.trim(),
        registrationNumber: values.registrationNumber?.trim(),
        registrationAuthority: values.registrationAuthority?.trim(),
      }));
      setStep(2);
      return updated;
    }, { success: 'Professional details saved.', fallback: 'Could not save professional details.' });
  };

  const savePractice = (values: Pick<DoctorOnboardingProfile, 'specializations' | 'procedures'>) => {
    if (!values.specializations.length || !values.procedures.length) return setError('Add at least one specialization and procedure.');
    void run(async () => {
      const updated = applyResponse(await doctorService.updateOnboarding('practice', values));
      setStep(3);
      return updated;
    }, { success: 'Practice details saved.', fallback: 'Could not save practice details.' });
  };

  const saveHours = (hours: WorkingHour[]) => {
    const invalid = findInvalidHours(hours);
    if (invalid) return setError(`${invalid.day}: closing time must be later than opening time.`);
    if (!hours.some((hour) => hour.isOpen)) return setError('Open at least one working day.');
    if (!clinicWorkingHours.length) return setError('Clinic working hours are not configured. Ask your Clinic Admin to set them first.');
    void run(async () => {
      const updated = applyResponse(await doctorService.updateOnboarding('practice', { workingHours: toDoctorWorkingHours(hours) }));
      // Saving valid hours completes this step; documents are the next step.
      setStep(4);

      return updated;
    }, { success: 'Working hours saved.', fallback: 'Could not save working hours.' });
  };

  const submitForVerification = () => void run(async () => {
    const updated = applyResponse(await doctorService.submitVerification());
    return updated;
  }, { success: 'Your profile was submitted to your Clinic Admin for verification.', fallback: 'Could not submit your profile for verification.' });

  const upload = (type: string, file: File) => void run(async () => {
    if (!profile?.id) throw new Error('Save your basic information before uploading documents.');
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) throw new Error('Choose a PDF, JPG, or PNG file.');
    if (file.size > 10 * 1024 * 1024) throw new Error('Each document must be 10 MB or smaller.');
    const updated = applyResponse(await doctorService.uploadOnboardingDocument(type, file));
    return updated;
  }, { success: `${type} uploaded and saved.`, fallback: 'Could not upload this document.' });

  const openDocument = (type: string) => void run(async () => {
    const url = URL.createObjectURL(await doctorService.getOnboardingDocument(type));
    openSignedUrl(url);
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }, { fallback: 'Could not open this document.' });

  const removeDocument = (type: string) => {
    if (!window.confirm(`Remove the uploaded ${type.replaceAll('_', ' ')}?`)) return;
    void run(async () => applyResponse(await doctorService.deleteOnboardingDocument(type)), {
      success: `${type.replaceAll('_', ' ')} removed.`,
      fallback: 'Could not remove this document.',
    });
  };

  const selectStep = (next: number) => {
    if (profile && (next > findResumeStep(profile) || (!profile.id && next > 0))) return setError('Complete and save the previous onboarding steps first.');
    setStep(next);
  };

  const savedDoctorHours = profile?.workingHours?.length
    ? toDisplayWorkingHours(profile.workingHours)
    : [];
  const hours = savedDoctorHours.some((hour) => hour.isOpen)
    ? savedDoctorHours
    : clinicWorkingHours.length
      ? clinicScheduleAsDisplayHours(clinicWorkingHours)
      : defaultHours;
  const reviewHours = profile ? toDisplayWorkingHours(profile.workingHours) : [];
  const openHours = reviewHours.filter((hour) => hour.isOpen);
  const documents = Array.isArray(profile?.documents)
    ? profile.documents.filter((document) => document && typeof document.documentType === 'string' && document.documentType.trim()).map((document) => ({
      ...document,
      documentType: document.documentType.replaceAll('_', ' '),
    }))
    : [];
  const reviewReady = Boolean(profile && hasCompleteDoctorHours(profile.workingHours) && documents.length > 0);
  const reviewItems: [string, string | number | null | undefined][] = profile ? [
    ['Name', `${profile.firstName} ${profile.lastName}`.trim()],
    ['Gender', profile.gender?.replaceAll('_', ' ') ?? 'Not provided'],
    ['Date of birth', profile.dateOfBirth ?? 'Not provided'],
    ['Professional title', profile.professionalTitle ?? 'Not provided'],
    ['Qualifications', profile.qualifications.join(', ') || 'Not provided'],
    ['Years of experience', profile.yearsOfExperience ?? 'Not provided'],
    ['Registration', profile.registrationNumber ?? 'Not provided'],
    ['Specializations', profile.specializations.join(', ') || 'Not provided'],
    ['Procedures', profile.procedures.join(', ') || 'Not provided'],
    ['Working days', `${openHours.length} of 7`],
    ['Documents', `${documents.length} uploaded`],
    ['Status', profile.onboardingStatus.replaceAll('_', ' ')],
  ] : [];

  const continueToReview = () => {
    if (!profile || !hasCompleteDoctorHours(profile.workingHours)) return setError('Save valid working hours before reviewing.');
    if (!documents.length) return setError('Upload at least one document before reviewing.');
    setStep(5);
  };

  const uploadAvatar = (file: File) => void avatarAction.run(async () => {
    const updated = await profileAvatarService.upload(file);
    dispatch(setUser(updated));
    return updated;
  }, { success: 'Profile picture updated.', fallback: 'Could not upload your profile picture.' });

  const removeAvatar = () => void avatarAction.run(async () => {
    const updated = await profileAvatarService.remove();
    dispatch(setUser(updated));
    return updated;
  }, { success: 'Profile picture removed.', fallback: 'Could not remove your profile picture.' });

  return (
    <div className="grid gap-5 [&>section]:mt-0">
      {profile?.onboardingStatus === 'VERIFIED' && analytics.error ? <Notices error={analytics.error} /> : null}
      {profile?.onboardingStatus === 'VERIFIED' ? <AnalyticsPanel {...analytics} mode="doctor" /> : null}
      <Notices error={error} message={message} />
      <Notices error={avatarAction.error} message={avatarAction.message} />
      {!profile && busy ? <Card className="overflow-hidden p-4 text-sm text-text-muted sm:p-5">Loading your onboarding profile...</Card> : null}
      {profile ? (
        <>
          <Card className="mt-0 overflow-hidden shadow-sm">
            <SectionHeading title="Your account picture" description="This picture appears in your doctor workspace and public profile." />
            <div className="p-4 sm:p-5"><ProfilePictureControl name={user.name} avatar={user.avatar} busy={avatarAction.busy} onUpload={uploadAvatar} onRemove={removeAvatar} /></div>
          </Card>
          {profile.onboardingStatus === 'PENDING_VERIFICATION' ? (
            <Card className="overflow-hidden pb-5">
              <Notice tone="warning" className="mx-4 mt-4 sm:mx-5 sm:mt-5">
                <strong>Your profile is awaiting clinic review</strong>
                <p className="mb-0 mt-1">Complete profile verification is required before you can access availability, workspace, queue, transactions, or analytics. Your Clinic Admin will review your submitted details.</p>
              </Notice>
            </Card>
          ) : profile.onboardingStatus === 'VERIFIED' ? <Notice tone="success">Your profile is verified. Doctor analytics and operational tools are available in the portal navigation.</Notice> : (
            <>
              {profile.onboardingStatus === 'REJECTED' && profile.rejectionReason ? <Notice tone="error"><strong>Changes requested</strong><p>{profile.rejectionReason}</p></Notice> : null}
              <StepTabs steps={steps} active={step} onSelect={selectStep} />

          {step === 0 ? <Card className="overflow-hidden pb-5"><SectionHeading title="Basic information" description="Add the personal details for your clinic profile." /><DoctorBasicForm initial={profile} busy={busy || Boolean(locked)} onSave={saveBasic} /></Card> : null}

          {step === 1 ? <Card className="overflow-hidden pb-5"><SectionHeading title="Professional details" description="Add your qualifications and professional registration information." /><DoctorProfessionalForm initial={profile} busy={busy || Boolean(locked)} onSave={saveProfessional} /></Card> : null}

          {step === 2 ? <Card className="overflow-hidden pb-5"><SectionHeading title="Practice details" description="Choose specializations offered by your clinic and list procedures." /><DoctorPracticeForm initial={profile} busy={busy || Boolean(locked)} clinicSpecializations={clinicSpecializations} onSave={savePractice} /></Card> : null}

          {step === 3 ? <Card className="overflow-hidden pb-5"><SectionHeading title="Working hours" description="Clinic hours are preselected. Keep or remove days, and set doctor hours within the clinic’s times." /><WorkingHoursForm key={`doctor-hours-${profile.workingHours.length}-${clinicWorkingHours.length}`} initial={hours} busy={busy || Boolean(locked)} onSave={saveHours} submitLabel="Save hours and continue" /></Card> : null}

          {step === 4 ? (
            <Card className="overflow-hidden pb-5">
              <SectionHeading title="Professional documents" description="Upload PDF, JPG, or PNG files up to 10 MB each." />
              <DocumentUploader types={docTypes} documents={documents}
                busy={busy} showStatus onUpload={upload} onOpen={openDocument} onDelete={removeDocument} />
              <div className="flex flex-col-reverse justify-between gap-3 px-4 pt-4 sm:flex-row sm:px-5">
                <Button type="button" variant="secondary" disabled={busy} onClick={() => setStep(3)}>Back to working hours</Button>
                <Button type="button" disabled={busy} onClick={continueToReview}>Continue to review</Button>
              </div>
            </Card>
          ) : null}

          {step === 5 ? (
            <Card className="overflow-hidden pb-5">
              <SectionHeading title="Review your onboarding details" description="Check your saved information and return to any step to make changes." />
              <DetailList items={reviewItems} />
              <SectionHeading title="Documents" description="Open a file to confirm the correct documents are attached." className="border-t" />
              <DocumentList items={documents.map((document) => ({ key: document.documentType, label: document.documentType, status: document.status }))} onOpen={openDocument} busy={busy} />
              {/* <SectionHeading title="Weekly working schedule" description="Review the days and hours you saved." className="border-t" />
              <DetailList items={reviewHours.map((hour) => [hour.day, hour.isOpen ? `${hour.startTime}–${hour.endTime}` : 'Closed'])} /> */}
              <div className="flex flex-col-reverse justify-between gap-3 px-4 pt-4 sm:flex-row sm:px-5">
                <Button type="button" variant="secondary" onClick={() => setStep(4)}>Back to documents</Button>
                <Button type="button" disabled={busy || locked || profile.onboardingStatus !== 'IN_PROGRESS' || !reviewReady} onClick={submitForVerification}>
                  {busy ? 'Submitting...' : profile.onboardingStatus === 'REJECTED' ? 'Save a correction to resubmit' : 'Submit for verification'}
                </Button>
              </div>
            </Card>
          ) : null}
            </>
          )}
        </>
      ) : null}
    </div>
  );
}
