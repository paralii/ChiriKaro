import { BadRequestError } from "@shared/errors/index.ts";

export const assertNotificationIdentity = (value: string): void => {
  if (!/^[a-f\d]{24}$/i.test(value))
    throw new BadRequestError("Notification identity is invalid");
};
