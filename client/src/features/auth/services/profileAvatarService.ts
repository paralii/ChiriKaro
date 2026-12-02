import { http } from '@/shared/lib/http';
import { API_ROUTES } from '@/shared/constants/apiRoutes';
import type { UserProfile } from '@/features/auth/store/authSlice';

type ApiEnvelope<T> = { data?: T };

export const profileAvatarService = {
  upload: async (file: File): Promise<UserProfile> => {
    const response = await http.post<ApiEnvelope<UserProfile>>(API_ROUTES.AUTH.PROFILE_AVATAR, file, { headers: { 'Content-Type': file.type } });
    if (!response.data.data) throw new Error('Updated profile was not returned.');
    return response.data.data;
  },
  remove: async (): Promise<UserProfile> => {
    const response = await http.delete<ApiEnvelope<UserProfile>>(API_ROUTES.AUTH.PROFILE_AVATAR);
    if (!response.data.data) throw new Error('Updated profile was not returned.');
    return response.data.data;
  },
};
