import type { IAIProvider } from "@application/interfaces/services/IAIProvider.ts";
import type { IPublicDirectoryRepository } from "@application/interfaces/repositories/IPublicDirectoryRepository.ts";
import type { IPublicListingIdService } from "@application/interfaces/services/IPublicListingIdService.ts";
import type { IGetPublicListingAvailabilityUseCase } from "@application/interfaces/use-cases/search/IGetPublicListingAvailabilityUseCase.ts";
import {
  parseResponseObject,
  responseText,
} from "@application/services/ai/ai-response-validation.ts";
import { ValidationError } from "@shared/errors/index.ts";
import { isCalendarDate } from "@shared/utils/calendar-date.ts";

export class RecommendDoctorsUseCase {
  constructor(
    private readonly directory: IPublicDirectoryRepository,
    private readonly listingIds: IPublicListingIdService,
    private readonly availability: IGetPublicListingAvailabilityUseCase,
    private readonly ai: IAIProvider,
  ) {}
  async execute(input: unknown) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw new ValidationError("Symptoms are required");
    const value = input as Record<string, unknown>;
    if (
      !Array.isArray(value.symptoms) ||
      value.symptoms.length < 1 ||
      value.symptoms.length > 12 ||
      value.symptoms.some(
        (item) => typeof item !== "string" || !item.trim() || item.length > 200,
      )
    )
      throw new ValidationError(
        "Enter between 1 and 12 symptoms (200 characters each)",
      );
    if (typeof value.date !== "string" || !isCalendarDate(value.date))
      throw new ValidationError("Choose a valid appointment date");
    const page = await this.directory.search({ skip: 0, limit: 50 });
    const candidates = await Promise.all(
      page.items.map(async (doctor) => {
        const listingId = this.listingIds.create({
          clinicId: doctor.clinicId,
          doctorUserId: doctor.doctorUserId,
        });
        try {
          const result = await this.availability.execute(
            listingId,
            value.date as string,
          );
          if (!result.slots.length) return null;
          return {
            listingId,
            clinicName: doctor.clinicName,
            doctorName: doctor.doctorName,
            professionalTitle: doctor.professionalTitle,
            specializations: doctor.specializations,
            consultationFee: doctor.consultationFee,
            currency: doctor.currency,
            availableTimes: result.slots.map((slot) => slot.localStartTime),
          };
        } catch {
          return null;
        }
      }),
    );
    const available = candidates.filter(
      (candidate): candidate is NonNullable<typeof candidate> =>
        candidate !== null,
    );
    const notice =
      "These suggestions are based on the symptoms entered and are not a diagnosis. Seek urgent care for severe or rapidly worsening symptoms.";
    if (!available.length)
      return { date: value.date, notice, recommendations: [] };
    const symptomText = (value.symptoms as string[]).map((item) => item.trim());
    const source = available.map(
      ({
        listingId,
        clinicName,
        doctorName,
        professionalTitle,
        specializations,
      }) => ({
        listingId,
        clinicName,
        doctorName,
        professionalTitle,
        specializations,
      }),
    );
    const response = parseResponseObject(
      await this.ai.generate(
        `Recommend relevant doctors from this directory for the patient's dental symptoms. Do not diagnose or recommend treatment. Return JSON {"recommendations":[{"listingId":"...","reason":"..."}]}; only use provided listingIds, at most 10, empty if no suitable match. Symptoms: ${JSON.stringify(symptomText)}. Doctors: ${JSON.stringify(source)}`,
      ),
    );
    if (
      !Array.isArray(response.recommendations) ||
      response.recommendations.length > 10
    )
      throw new ValidationError("AI recommendations were invalid");
    const byId = new Map(
      available.map((candidate) => [candidate.listingId, candidate]),
    );
    const recommendations = response.recommendations.flatMap((row) => {
      if (!row || typeof row !== "object" || Array.isArray(row)) return [];
      const entry = row as Record<string, unknown>;
      const candidate =
        typeof entry.listingId === "string"
          ? byId.get(entry.listingId)
          : undefined;
      return candidate
        ? [{ ...candidate, reason: responseText(entry.reason, "reason", 500) }]
        : [];
    });
    return { date: value.date, notice, recommendations };
  }
}
