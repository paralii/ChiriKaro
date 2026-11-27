import type {
  ConsultationData,
  MedicalHistory,
} from "@domain/entities/consultation.entity.ts";
import { ValidationError } from "@shared/errors/index.ts";
const text = (v: unknown, field: string, max = 4000): string => {
  if (v === undefined || v === null || v === "") return "";
  if (typeof v !== "string" || v.length > max)
    throw new ValidationError(
      `${field} must be text of at most ${max} characters`,
    );
  return v.trim();
};
const strings = (v: unknown, field: string): string[] => {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > 100)
    throw new ValidationError(`${field} must be a list of at most 100 entries`);
  return v.map((item) => text(item, field, 300));
};
const number = (
  v: unknown,
  field: string,
  min: number,
  max: number,
): number | null => {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max)
    throw new ValidationError(`${field} must be between ${min} and ${max}`);
  return n;
};
export function parseMedicalHistory(v: unknown): MedicalHistory {
  if (!v || typeof v !== "object" || Array.isArray(v))
    throw new ValidationError("Medical history must be an object");
  const r = v as Record<string, unknown>;
  return {
    existingConditions: strings(r.existingConditions, "existingConditions"),
    allergies: strings(r.allergies, "allergies"),
    medications: strings(r.medications, "medications"),
    previousSurgeries: strings(r.previousSurgeries, "previousSurgeries"),
    dentalHistory: text(r.dentalHistory, "dentalHistory"),
    remarks: text(r.remarks, "medical history remarks"),
  };
}
export function parseConsultationData(v: unknown): ConsultationData {
  if (!v || typeof v !== "object" || Array.isArray(v))
    throw new ValidationError("Consultation data must be an object");
  const r = v as Record<string, unknown>;
  const rows = <T>(
    value: unknown,
    name: string,
    parse: (x: Record<string, unknown>) => T,
  ): T[] => {
    if (value == null) return [];
    if (!Array.isArray(value) || value.length > 100)
      throw new ValidationError(`${name} must contain at most 100 entries`);
    return value.map((row) => {
      if (!row || typeof row !== "object" || Array.isArray(row))
        throw new ValidationError(`${name} entries must be objects`);
      return parse(row as Record<string, unknown>);
    });
  };
  return {
    chiefComplaint: text(r.chiefComplaint, "chiefComplaint"),
    symptoms: strings(r.symptoms, "symptoms"),
    painLevel: number(r.painLevel, "painLevel", 0, 10),
    examinationFindings: text(r.examinationFindings, "examinationFindings"),
    clinicalNotes: text(r.clinicalNotes, "clinicalNotes"),
    dentalChart: rows(r.dentalChart, "dentalChart", (x) => ({
      toothNumber: text(x.toothNumber, "toothNumber", 8),
      condition: text(x.condition, "condition", 300),
      affectedSurface: text(x.affectedSurface, "affectedSurface", 100),
      observations: text(x.observations, "observations"),
    })),
    diagnoses: rows(r.diagnoses, "diagnoses", (x) => ({
      diagnosis: text(x.diagnosis, "diagnosis", 500),
      affectedTeeth: strings(x.affectedTeeth, "affectedTeeth"),
      severity: text(x.severity, "severity", 100),
      remarks: text(x.remarks, "diagnosis remarks"),
    })),
    treatmentPlan: rows(r.treatmentPlan, "treatmentPlan", (x) => ({
      procedure: text(x.procedure, "procedure", 500),
      affectedTeeth: strings(x.affectedTeeth, "affectedTeeth"),
      estimatedCost: number(x.estimatedCost, "estimatedCost", 0, 100000000),
      numberOfSessions: number(x.numberOfSessions, "numberOfSessions", 1, 1000),
      instructions: text(x.instructions, "treatment instructions"),
    })),
    prescriptions: rows(r.prescriptions, "prescriptions", (x) => {
      const medicine = text(x.medicine, "medicine", 500),
        dosage = text(x.dosage, "dosage", 300),
        frequency = text(x.frequency, "frequency", 300),
        duration = text(x.duration, "duration", 300);
      if (!medicine || !dosage || !frequency || !duration)
        throw new ValidationError(
          "Each prescription requires medicine, dosage, frequency and duration",
        );
      return {
        medicine,
        dosage,
        frequency,
        duration,
        instructions: text(x.instructions, "prescription instructions"),
      };
    }),
  };
}
