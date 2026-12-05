import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type Role =
  | "PATIENT"
  | "DOCTOR"
  | "CLINIC_ADMIN"
  | "SUPER_ADMIN"
  | "STAFF";

export const DEFAULT_ROLE_AVATARS: Partial<Record<Role, string>> = {
  PATIENT: "https://res.cloudinary.com/chapter-one/image/upload/v1796450814/profile-avatars/823b9e18-6096-4db9-a229-7166edc897e6.png",
  CLINIC_ADMIN: "https://res.cloudinary.com/chapter-one/image/upload/v1796452589/profile-avatars/c46cff00-cb49-4303-bf37-775c5e91d5b9.png",
  DOCTOR: "https://res.cloudinary.com/chapter-one/image/upload/v1796454509/profile-avatars/95c202c1-f358-4dd4-a144-1aa640f00936.png",
  STAFF: "https://res.cloudinary.com/chapter-one/image/upload/v1796464688/profile-avatars/55f780a0-71ea-475e-b1be-07e81b4a47b8.png",
};

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: Role;
  clinicId?: string | null;
  avatar?: string | null;
}

export const withRoleAvatar = (user: UserProfile): UserProfile => ({
  ...user,
  avatar: user.avatar || DEFAULT_ROLE_AVATARS[user.role] || null,
});

interface AuthState {
  user: UserProfile | null;
}
const persistedAuth = localStorage.getItem("chirikaro-auth");

const initialState: AuthState = {
  user: persistedAuth ? JSON.parse(persistedAuth).user : null,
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
