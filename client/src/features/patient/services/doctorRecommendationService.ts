import { API_ROUTES } from '@/shared/constants/apiRoutes';
import { http } from '@/shared/lib/http';
type Recommendation = { listingId: string; clinicName: string; doctorName: string; professionalTitle: string | null; specializations: string[]; consultationFee: number; currency: string; availableTimes: string[]; reason: string };
type Result = { date: string; notice: string; recommendations: Recommendation[] };
export const doctorRecommendationService = { recommend: async (symptoms: string[], date: string) => { const response = await http.post<{ data?: Result }>(API_ROUTES.PATIENT.DOCTOR_RECOMMENDATIONS, { symptoms, date }); if (!response.data.data) throw new Error('Doctor suggestions were not returned.'); return response.data.data; } };
