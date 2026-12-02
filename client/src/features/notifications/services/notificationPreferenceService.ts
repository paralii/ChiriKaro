import { api } from '@/shared/lib/http';
export type NotificationPreferences = { queueUpdates: boolean; refundUpdates: boolean; accountUpdates: boolean };
type Envelope<T> = { data?: T };
const path = '/settings/notification-preferences';
export const notificationPreferenceService = {
  async get() { const result = await api.get<Envelope<NotificationPreferences>>(path); if (!result.data) throw new Error('Notification settings were not returned.'); return result.data; },
  async update(patch: Partial<NotificationPreferences>) { const result = await api.patch<Envelope<NotificationPreferences>>(path, patch); if (!result.data) throw new Error('Updated notification settings were not returned.'); return result.data; },
};
