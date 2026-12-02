import { api } from '@/shared/lib/http';
import { API_ROUTES } from '@/shared/constants/apiRoutes';

export type Notification = { notificationId: string; type: string; title: string; message: string; targetPath: string | null; readAt: string | null; createdAt: string };
type Envelope<T> = { data?: T; meta?: { page: number; limit: number; totalItems: number; totalPages: number } };

export const notificationService = {
  async list(page = 1, limit = 10) {
    const result = await api.get<Envelope<Notification[]>>(`${API_ROUTES.NOTIFICATIONS.LIST}?page=${page}&limit=${limit}`);
    return { items: result.data ?? [], meta: result.meta ?? { page, limit, totalItems: 0, totalPages: 0 } };
  },
  async unreadCount() {
    const result = await api.get<Envelope<{ count: number }>>(API_ROUTES.NOTIFICATIONS.UNREAD_COUNT);
    return result.data?.count ?? 0;
  },
  async markRead(id: string) { return api.patch<Envelope<Notification>>(API_ROUTES.NOTIFICATIONS.MARK_READ(id)); },
  async markAllRead() { return api.patch<Envelope<{ updated: number }>>(API_ROUTES.NOTIFICATIONS.READ_ALL); },
};
