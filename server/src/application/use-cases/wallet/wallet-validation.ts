import { BadRequestError } from "@shared/errors/index.ts";
export const validateWalletOwner = (ownerId: string): void => {
  if (!/^[a-f\d]{24}$/i.test(ownerId))
    throw new BadRequestError("Wallet owner ID is invalid");
};
export const validateWalletOperation = (
  ownerId: string,
  reference: string,
  amountMinor: number,
  detail: string,
): void => {
  if (!/^[a-f\d]{24}$/i.test(ownerId) || !/^[a-f\d]{24}$/i.test(reference))
    throw new BadRequestError(`Wallet owner or ${detail} ID is invalid`);
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 1)
    throw new BadRequestError(`Wallet ${detail} amount is invalid`);
};
