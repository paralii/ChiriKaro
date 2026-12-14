import { Role } from "@domain/value-objects/Role.ts";

const DEFAULT_PROFILE_AVATARS: Partial<Record<Role, string>> = {
  [Role.PATIENT]:
    "chirikaro-profile-images/fda79d15-903f-48cc-8361-95894d1065df.png",
  [Role.CLINIC_ADMIN]:
    "chirikaro-profile-images/5cd37f40-18e4-4893-98d1-f57f5fb7a84c.png",
  [Role.DOCTOR]:
    "chirikaro-profile-images/65970b96-debc-471a-8cd2-3ec9d665e479.png",
  [Role.STAFF]:
    "chirikaro-profile-images/03a307d0-679c-473c-a995-b86dd53a705c.png",
};

export function defaultProfileAvatar(role: Role): string | null {
  return DEFAULT_PROFILE_AVATARS[role] ?? null;
}
