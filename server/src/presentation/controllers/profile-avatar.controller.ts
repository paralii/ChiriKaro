import type { NextFunction, Request, Response } from "express";
import type { IUserRepository } from "@application/interfaces/repositories/IUserRepository.ts";
import type { IProfileAvatarStorage } from "@application/interfaces/services/IProfileAvatarStorage.ts";
import { ApiResponse } from "@presentation/http/ApiResponse.ts";
import { ValidationError, NotFoundError } from "@shared/errors/index.ts";

export class ProfileAvatarController {
  constructor(
    private readonly _users: IUserRepository,
    private readonly _storage: IProfileAvatarStorage,
  ) {}

  upload = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!Buffer.isBuffer(req.body))
        throw new ValidationError(
          "Upload a JPEG, PNG, or WebP profile picture",
        );
      const user = await this._users.findById(req.user!.sub);
      if (!user) throw new NotFoundError("User");
      const avatar = await this._storage.save(
        req.body,
        req.headers["content-type"] ?? "",
      );
      user.updateAvatar(avatar);
      const saved = await this._users.update(user);
      ApiResponse.success(res, "Profile picture updated.", {
        id: saved.id,
        name: saved.name,
        email: saved.email,
        role: saved.role,
        clinicId: saved.clinicId,
        avatar: saved.avatar ?? null,
      });
    } catch (error) {
      next(error);
    }
  };

  read = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const key = typeof req.query.key === "string" ? req.query.key : "";
      const image = await this._storage.read(key);
      res.setHeader("Content-Type", image.contentType);
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.status(200).send(image.content);
    } catch (error) {
      next(error);
    }
  };

  remove = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = await this._users.findById(req.user!.sub);
      if (!user) throw new NotFoundError("User");
      user.updateAvatar(null);
      const saved = await this._users.update(user);
      ApiResponse.success(res, "Profile picture removed.", {
        id: saved.id,
        name: saved.name,
        email: saved.email,
        role: saved.role,
        clinicId: saved.clinicId,
        avatar: saved.avatar ?? null,
      });
    } catch (error) {
      next(error);
    }
  };
}
