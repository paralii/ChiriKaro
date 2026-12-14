import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type Role =
  | "PATIENT"
  | "DOCTOR"
  | "CLINIC_ADMIN"
  | "SUPER_ADMIN"
  | "STAFF";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: Role;
  clinicId?: string | null;
  avatar?: string | null;
}

const DEFAULT_AVATARS: Partial<Record<Role, string>> = {
  PATIENT:
    "chirikaro-profile-images/fda79d15-903f-48cc-8361-95894d1065df.png",
  CLINIC_ADMIN:
    "chirikaro-profile-images/5cd37f40-18e4-4893-98d1-f57f5fb7a84c.png",
  DOCTOR:
    "chirikaro-profile-images/65970b96-debc-471a-8cd2-3ec9d665e479.png",
  STAFF:
    "chirikaro-profile-images/03a307d0-679c-473c-a995-b86dd53a705c.png",
};

export const withRoleAvatar = (user: UserProfile): UserProfile => ({
  ...user,
  avatar: user.avatar ?? DEFAULT_AVATARS[user.role] ?? null,
});

interface AuthState {
  user: UserProfile | null;
}
const persistedAuth = localStorage.getItem("chirikaro-auth");

const initialState: AuthState = {
  user: persistedAuth
    ? withRoleAvatar(JSON.parse(persistedAuth).user)
    : null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<UserProfile | null>) => {
      state.user = action.payload ? withRoleAvatar(action.payload) : null;
    },

    logout: (state) => {
      state.user = null;
    },
  },
});

export const { setUser, logout } = authSlice.actions;
export default authSlice.reducer;
