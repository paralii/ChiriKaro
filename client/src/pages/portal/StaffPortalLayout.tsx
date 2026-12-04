import { Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import { BrandLockup } from "@/components/atoms/BrandLockup";
import { SideMark } from "@/components/molecules/NavItem";
import { PageHeading } from "@/components/molecules/PageHeading";
import { PortalTopbar } from "@/components/organisms/PortalTopbar";
import { PortalTemplate } from "@/components/templates/PortalTemplate";
import { useLogout } from "@/features/auth/hooks/useLogout";
import { sideLinkClass } from "@/shared/utils/sideLinkClass";
import { useAppSelector } from "@/store/hooks";
import { ConfirmedSignOutButton } from "@/components/organisms/ConfirmedSignOutButton";

const items = [
  { path: "/staff/dashboard", label: "Overview" },
  { path: "/staff/queue", label: "Clinic queue" },
  { path: "/staff/treatment-plans", label: "Treatment plans" },
  { path: "/staff/settings", label: "Settings" },
];
export default function StaffPortalLayout() {
  const user = useAppSelector((state) => state.auth.user);
  const location = useLocation();
  const logout = useLogout();
  if (user?.role !== "STAFF") return <Navigate to="/" replace />;
  const title = location.pathname.includes("queue")
    ? "Clinic queue"
    : location.pathname.includes("treatment-plans")
      ? "Treatment plans"
      : location.pathname.includes("settings")
        ? "Settings"
      : location.pathname.includes("profile")
        ? "Profile settings"
      : "Overview";
  return (
    <PortalTemplate
      sidebar={
        <aside className="sticky top-0 flex h-screen flex-col border-r border-border bg-surface-elevated px-4 pt-6 pb-4 max-md:static max-md:h-auto max-md:border-r-0 max-md:border-b">
          <BrandLockup />
          <div className="mx-2 mt-8 text-sm font-semibold">{user.name}</div>
          <nav
            aria-label="Staff navigation"
            className="mt-5 grid gap-1 max-md:flex"
          >
            {items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `${sideLinkClass(isActive)} focus-visible:outline-2 focus-visible:outline-focus`
                }
              >
                <SideMark />
                {item.label}
              </NavLink>
            ))}
          <NavLink to="/staff/profile" className={({ isActive }) => `${sideLinkClass(isActive)} focus-visible:outline-2 focus-visible:outline-focus`}><SideMark />Profile settings</NavLink>
          </nav>
          <ConfirmedSignOutButton className="mt-auto rounded p-3 text-left text-sm" onSignOut={logout}>Sign out</ConfirmedSignOutButton>
        </aside>
      }
      topbar={
        <PortalTopbar
          title={title}
          userName={user.name}
          userAvatar={user.avatar}
          profileTo="/staff/profile"
          profileHint="Update your account email and password."
        />
      }
    >
      <PageHeading eyebrow="Staff workspace" title={title} />
      <Outlet />
    </PortalTemplate>
  );
}
