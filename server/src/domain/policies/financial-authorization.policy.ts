import { Role } from "@domain/value-objects/Role.ts";

export const FINANCIAL_ROLE_POLICY = {
  wallet: {
    read: [Role.PATIENT, Role.CLINIC_ADMIN, Role.SUPER_ADMIN],
    transact: [Role.PATIENT],
    adjust: [Role.SUPER_ADMIN],
  },
  refund: {
    read: [Role.PATIENT, Role.CLINIC_ADMIN, Role.SUPER_ADMIN],
    request: [Role.PATIENT],
    review: [Role.CLINIC_ADMIN],
    issue: [Role.CLINIC_ADMIN],
  },
  dispute: {
    read: [Role.PATIENT, Role.CLINIC_ADMIN, Role.SUPER_ADMIN],
    submit: [Role.PATIENT],
    resolve: [Role.SUPER_ADMIN],
  },
  notification: {
    read: Object.values(Role),
    managePreferences: Object.values(Role),
  },
} as const satisfies Record<string, Record<string, readonly Role[]>>;

export type FinancialResource = keyof typeof FINANCIAL_ROLE_POLICY;
export type FinancialAction<R extends FinancialResource> =
  keyof (typeof FINANCIAL_ROLE_POLICY)[R];

export function canPerformFinancialAction<R extends FinancialResource>(
  role: Role,
  resource: R,
  action: FinancialAction<R>,
): boolean {
  const allowed = FINANCIAL_ROLE_POLICY[resource][action] as readonly Role[];
  return allowed.includes(role);
}
