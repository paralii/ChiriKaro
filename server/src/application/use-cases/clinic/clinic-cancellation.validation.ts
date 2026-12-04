import { BadRequestError } from "@shared/errors/index.ts";

export const validateClinicId = (clinicId: string): void => {
  if (!/^[a-f\d]{24}$/i.test(clinicId))
    throw new BadRequestError("Clinic ID is invalid");
};

export const validateCancellationReview = (input: {
  appointmentId: string;
  clinicId: string;
  actorId: string;
  status: "APPROVED" | "REJECTED";
  reason?: string;
}): string | undefined => {
  if (
    ![input.appointmentId, input.clinicId, input.actorId].every((id) =>
      /^[a-f\d]{24}$/i.test(id),
    )
  )
    throw new BadRequestError("Appointment, clinic, or reviewer ID is invalid");
  const reason = input.reason?.trim();
  if (input.status === "REJECTED" && !reason)
    throw new BadRequestError(
      "A reason is required when rejecting a cancellation",
    );
  if ((reason?.length ?? 0) > 1000)
    throw new BadRequestError("Review reason cannot exceed 1000 characters");
  return reason;
};
