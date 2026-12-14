import express, { Router } from "express";
import type { RequestHandler } from "express";
import { API_ROUTES } from "@presentation/config/apiRoutes.ts";

import type { AuthController } from "@presentation/controllers/auth.controller.ts";
import type { ProfileAvatarController } from "@presentation/controllers/profile-avatar.controller.ts";

export interface AuthRouterMiddlewares {
  authenticate: RequestHandler;
  googleRedirect?: RequestHandler;
  googleAuthenticate?: RequestHandler;
  registerRateLimiter?: RequestHandler;
  loginRateLimiter?: RequestHandler;
  otpVerifyRateLimiter?: RequestHandler;
  otpResendRateLimiter?: RequestHandler;
  emailChangeRequestRateLimiter?: RequestHandler;
  emailChangeVerifyRateLimiter?: RequestHandler;
  passwordResetRateLimiter?: RequestHandler;
}

export function createAuthRouter(
  authController: AuthController,
  profileAvatarController: ProfileAvatarController,
  middlewares: AuthRouterMiddlewares,
): Router {
  const router = Router();

  const {
    authenticate,
    googleRedirect,
    googleAuthenticate,
    registerRateLimiter,
    loginRateLimiter,
    otpVerifyRateLimiter,
    otpResendRateLimiter,
    emailChangeRequestRateLimiter,
    emailChangeVerifyRateLimiter,
    passwordResetRateLimiter,
  } = middlewares;

  router.post(
    API_ROUTES.AUTH.REGISTER,
    ...(registerRateLimiter ? [registerRateLimiter] : []),
    authController.register,
  );
  router.post(
    API_ROUTES.AUTH.LOGIN,
    ...(loginRateLimiter ? [loginRateLimiter] : []),
    authController.login,
  );
  router.post(API_ROUTES.AUTH.REFRESH_TOKEN, authController.refreshToken);
  router.post(API_ROUTES.AUTH.LOGOUT, authenticate, authController.logout);

  router.get(API_ROUTES.AUTH.PROFILE, authenticate, authController.getProfile);
  router.post(
    API_ROUTES.AUTH.PROFILE_AVATAR,
    authenticate,
    express.raw({
      type: ["image/jpeg", "image/png", "image/webp"],
      limit: "3mb",
    }),
    profileAvatarController.upload,
  );
  router.get(
    API_ROUTES.AUTH.PROFILE_AVATAR,
    authenticate,
    profileAvatarController.read,
  );
  router.delete(
    API_ROUTES.AUTH.PROFILE_AVATAR,
    authenticate,
    profileAvatarController.remove,
  );

  router.post(
    API_ROUTES.AUTH.VERIFY_OTP,
    ...(otpVerifyRateLimiter ? [otpVerifyRateLimiter] : []),
    authController.verifyOtp,
  );
  router.post(
    API_ROUTES.AUTH.RESEND_OTP,
    ...(otpResendRateLimiter ? [otpResendRateLimiter] : []),
    authController.resendOtp,
  );

  router.post(
    API_ROUTES.AUTH.FORGOT_PASSWORD,
    ...(passwordResetRateLimiter ? [passwordResetRateLimiter] : []),
    authController.forgotPassword,
  );
  router.post(
    API_ROUTES.AUTH.RESET_PASSWORD,
    ...(passwordResetRateLimiter ? [passwordResetRateLimiter] : []),
    authController.resetPassword,
  );
  router.post(
    API_ROUTES.AUTH.CHANGE_PASSWORD,
    authenticate,
    authController.changePassword,
  );
  router.post(
    API_ROUTES.AUTH.REQUEST_EMAIL_CHANGE,
    authenticate,
    ...(emailChangeRequestRateLimiter ? [emailChangeRequestRateLimiter] : []),
    authController.requestEmailChange,
  );
  router.post(
    API_ROUTES.AUTH.VERIFY_EMAIL_CHANGE,
    authenticate,
    ...(emailChangeVerifyRateLimiter ? [emailChangeVerifyRateLimiter] : []),
    authController.verifyEmailChange,
  );

  if (googleRedirect) {
    router.get(API_ROUTES.AUTH.GOOGLE, googleRedirect);
  }

  if (googleAuthenticate) {
    router.get(
      API_ROUTES.AUTH.GOOGLE_CALLBACK,
      googleAuthenticate,
      authController.googleAuth,
    );
  }

  return router;
}
