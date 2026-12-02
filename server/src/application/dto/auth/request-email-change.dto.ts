export interface RequestEmailChangeDto {
  userId: string;
  newEmail: string;
  currentPassword?: string;
}
