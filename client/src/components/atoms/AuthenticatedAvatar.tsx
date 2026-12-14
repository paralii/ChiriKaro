import { useEffect, useState, type ReactNode } from "react";
import { API_ROUTES } from "@/shared/constants/apiRoutes";
import { http } from "@/shared/lib/http";

const avatarCache = new Map<string, { src: string; cachedAt: number }>();
const avatarRequests = new Map<string, Promise<string>>();
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHED_AVATARS = 128;

function cachedAvatar(key: string): string | null {
  const cached = avatarCache.get(key);
  if (!cached) return null;
  if (Date.now() - cached.cachedAt > CACHE_TTL_MS) {
    avatarCache.delete(key);
    return null;
  }
  return cached.src;
}

function loadAvatar(key: string): Promise<string> {
  const cached = cachedAvatar(key);
  if (cached) return Promise.resolve(cached);
  const pending = avatarRequests.get(key);
  if (pending) return pending;

  const request = http.get<Blob>(API_ROUTES.AUTH.PROFILE_AVATAR, {
    params: { key },
    responseType: "blob",
  }).then(({ data }) => {
    const src = URL.createObjectURL(data);
    const replaced = avatarCache.get(key);
    if (replaced) URL.revokeObjectURL(replaced.src);
    const oldest = avatarCache.keys().next().value;
    if (avatarCache.size >= MAX_CACHED_AVATARS && oldest) {
      const evicted = avatarCache.get(oldest);
      if (evicted) URL.revokeObjectURL(evicted.src);
      avatarCache.delete(oldest);
    }
    avatarCache.set(key, { src, cachedAt: Date.now() });
    return src;
  }).finally(() => avatarRequests.delete(key));
  avatarRequests.set(key, request);
  return request;
}

export function AuthenticatedAvatar({ avatar, alt, className, fallback = null }: {
  avatar?: string | null;
  alt: string;
  className?: string;
  fallback?: ReactNode;
}) {
  const [, setRefresh] = useState(0);
  const validKey = avatar && /^(?:chirikaro-profile-images|profile-avatars)\/[a-f\d-]{36}\.(jpg|png|webp)$/i.test(avatar)
    ? avatar
    : null;
  const cached = validKey ? avatarCache.get(validKey) : undefined;
  const src = cached?.src ?? null;

  useEffect(() => {
    if (!validKey || cachedAvatar(validKey)) return;
    let active = true;
    void loadAvatar(validKey).then(() => {
      if (active) setRefresh((value) => value + 1);
    }).catch(() => undefined);
    return () => {
      active = false;
    };
  }, [validKey]);

  return src ? <img src={src} alt={alt} className={className} /> : fallback;
}
