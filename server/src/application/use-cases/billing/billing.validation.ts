import type {
  BillingFilters,
  SettlementFilters,
} from "@application/dto/billing/billing.dto.ts";
import { BadRequestError } from "@shared/errors/index.ts";

const isObjectId = (value: string): boolean => /^[a-f\d]{24}$/i.test(value);

export const validateBillingFilters = (filters: BillingFilters): void => {
  validatePagination(filters.page, filters.limit);
  validateDateRange(filters.from, filters.to);
  if (filters.appointmentId && !isObjectId(filters.appointmentId))
    throw new BadRequestError("Appointment ID is invalid");
};

export const validateSettlementFilters = (filters: SettlementFilters): void => {
  validatePagination(filters.page, filters.limit);
  if (filters.clinicId && !isObjectId(filters.clinicId))
    throw new BadRequestError("Clinic ID is invalid");
  validateDateRange(filters.from, filters.to);
};

export const validateSettlementInput = (input: {
  clinicId: string;
  paymentIds: string[];
  createdBy: string;
}): void => {
  if (!isObjectId(input.clinicId) || !isObjectId(input.createdBy))
    throw new BadRequestError("Clinic or user identity is invalid");
  if (
    !input.paymentIds.length ||
    input.paymentIds.length > 100 ||
    input.paymentIds.some((id) => !isObjectId(id)) ||
    new Set(input.paymentIds).size !== input.paymentIds.length
  ) {
    throw new BadRequestError(
      "Provide between 1 and 100 unique valid payment IDs",
    );
  }
};

export const validateSettlementId = (id: string): void => {
  if (!isObjectId(id)) throw new BadRequestError("Settlement ID is invalid");
};

export const validateSettlementTransition = (input: {
  id: string;
  actorId: string;
}): void => {
  if (!isObjectId(input.id) || !isObjectId(input.actorId))
    throw new BadRequestError("Settlement or user identity is invalid");
};

export const validateDateRange = (from: Date | null, to: Date | null): void => {
  if (
    (from && Number.isNaN(from.getTime())) ||
    (to && Number.isNaN(to.getTime())) ||
    (from && to && from > to)
  ) {
    throw new BadRequestError("Date range is invalid");
  }
};

const validatePagination = (page: number, limit: number): void => {
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    throw new BadRequestError(
      "Page must be positive and limit must be between 1 and 100",
    );
  }
};
