export interface VerifyEmailChangeDto {
  userId: string;
  newEmail: string;
  code: string;
}
