import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAppDispatch } from '@/store/hooks';
import { setUser } from '@/features/auth/store/authSlice';
import { authService } from '@/features/auth/services/authService';
import { Notice } from '@/components/atoms/Notice';
import { Skeleton } from '@/components/atoms/Skeleton';
import { TextLink } from '@/components/atoms/TextLink';

const destinations = {
  SUPER_ADMIN: '/app/dashboard',
  CLINIC_ADMIN: '/clinic/dashboard',
  DOCTOR: '/doctor/dashboard',
  STAFF: '/staff/dashboard',
  PATIENT: '/patient/dashboard',
} as const;

export default function GoogleAuthCallbackPage() {
  const [params] = useSearchParams();
  const [error, setError] = useState(() => params.get('error') ?? (params.get('success') === '1' ? '' : 'Google sign-in was cancelled or could not be completed.'));
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  useEffect(() => {
    let active = true;
    if (params.get('error') || params.get('success') !== '1') {
      return () => { active = false; };
    }

    void authService.getProfile()
      .then((response) => {
        if (!active) return;
        const profile = response as { data?: { id: string; name: string; email: string; role: keyof typeof destinations; clinicId?: string | null; avatar?: string | null } };
        if (!profile.data) throw new Error('Your signed-in profile could not be loaded.');
        dispatch(setUser(profile.data));
        navigate(destinations[profile.data.role], { replace: true });
      })
      .catch(() => {
        if (active) setError('Google sign-in could not be completed. Please try again.');
      });
    return () => { active = false; };
  }, [dispatch, navigate, params]);

  return (
    <main className="grid min-h-screen place-items-center bg-page p-4 sm:p-6">
      <section className="w-full max-w-md rounded-xl border border-border bg-surface-elevated p-6 text-center shadow-md sm:p-8">
        {error ? (
          <>
            <Notice tone="error" className="mb-5 text-left">{error}</Notice>
            <TextLink to="/register/patient" className="min-h-10 justify-center">Return to patient registration</TextLink>
          </>
        ) : <div role="status" aria-busy="true" className="grid justify-items-center gap-4">
          <span className="sr-only">Completing Google sign-up…</span>
          <Skeleton className="size-14 rounded-full" />
          <div className="grid w-full justify-items-center gap-2">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-full max-w-xs" />
          </div>
          <Skeleton className="h-10 w-40 rounded-md" />
        </div>}
      </section>
    </main>
  );
}
