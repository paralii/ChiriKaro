import { randomUUID, createHash } from "node:crypto";
import type { IProfileAvatarStorage } from "@application/interfaces/services/IProfileAvatarStorage.ts";
import { env } from "@infrastructure/config/env.ts";
import { logger } from "@infrastructure/logger/logger.ts";
import { BadRequestError, InternalServerError } from "@shared/errors/index.ts";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};
const MAX_AVATAR_SIZE = 3 * 1024 * 1024;
const AVATAR_FOLDER = "chirikaro-profile-images";

function matchesImageType(content: Buffer, contentType: string): boolean {
  if (contentType === "image/jpeg")
    return (
      content.length >= 3 &&
      content[0] === 0xff &&
      content[1] === 0xd8 &&
      content[2] === 0xff
    );
  if (contentType === "image/png")
    return (
      content.length >= 8 &&
      content
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    );
  if (contentType === "image/webp")
    return (
      content.length >= 12 &&
      content.toString("ascii", 0, 4) === "RIFF" &&
      content.toString("ascii", 8, 12) === "WEBP"
    );
  return false;
}

function signature(parameters: Record<string, string>) {
  const serialized = Object.entries(parameters)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  return createHash("sha1")
    .update(`${serialized}${env.CLOUDINARY_API_SECRET}`)
    .digest("hex");
}

export class CloudinaryProfileAvatarStorage implements IProfileAvatarStorage {
  async save(content: Buffer, contentType: string): Promise<string> {
    if (!IMAGE_TYPES.has(contentType))
      throw new BadRequestError(
        "Profile pictures must be JPEG, PNG, or WebP images",
      );
    if (!content.length || content.length > MAX_AVATAR_SIZE)
      throw new BadRequestError(
        "Profile pictures must be between 1 byte and 3 MB",
      );
    if (!matchesImageType(content, contentType))
      throw new BadRequestError(
        "The uploaded file does not match its image type",
      );

    const timestamp = Math.floor(Date.now() / 1000).toString();
    const publicId = `${AVATAR_FOLDER}/${randomUUID()}`;
    const parameters = {
      asset_folder: AVATAR_FOLDER,
      public_id: publicId,
      timestamp,
      type: "private",
    };
    const form = new FormData();
    form.set(
      "file",
      new Blob([new Uint8Array(content)], { type: contentType }),
      `${publicId.split("/").at(-1)}.${contentType.split("/")[1]}`,
    );
    form.set("api_key", env.CLOUDINARY_API_KEY);
    form.set("timestamp", timestamp);
    form.set("asset_folder", AVATAR_FOLDER);
    form.set("public_id", publicId);
    form.set("type", "private");
    form.set("signature", signature(parameters));

    let response: Response;
    try {
      response = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME)}/image/upload`,
        { method: "POST", body: form },
      );
    } catch {
      throw new InternalServerError("Profile picture storage is unavailable");
    }
    const result = (await response.json().catch(() => null)) as {
      public_id?: unknown;
      error?: { message?: unknown };
    } | null;
    if (!response.ok) {
      const providerMessage =
        typeof result?.error?.message === "string"
          ? result.error.message.slice(0, 300)
          : "Unknown upload error";
      logger.error("Cloudinary profile avatar upload rejected", {
        status: response.status,
        providerMessage,
        contentType,
        sizeBytes: content.length,
      });
      throw new InternalServerError("Could not save the profile picture");
    }
    if (result?.public_id !== publicId)
      throw new InternalServerError(
        "Profile picture storage returned an invalid result",
      );
    return `${publicId}${IMAGE_EXTENSIONS[contentType]}`;
  }

  async read(key: string): Promise<{ content: Buffer; contentType: string }> {
    const match = /^(?:chirikaro-profile-images|profile-avatars)\/([a-f\d-]{36})(\.jpg|\.png|\.webp)$/i.exec(
      key,
    );
    if (!match)
      throw new BadRequestError("Invalid profile picture reference");
    const publicId = `${key.split("/")[0]}/${match[1]}`;

    const expiresAt = (Math.floor(Date.now() / 1000) + 60).toString();
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const parameters = { expires_at: expiresAt, public_id: publicId, timestamp };
    const query = new URLSearchParams({
      ...parameters,
      api_key: env.CLOUDINARY_API_KEY,
      signature: signature(parameters),
    });
    let response: Response;
    try {
      response = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME)}/image/download?${query.toString()}`,
      );
    } catch {
      throw new InternalServerError("Profile picture storage is unavailable");
    }
    if (response.status === 404) throw new BadRequestError("Profile picture not found");
    if (!response.ok) throw new InternalServerError("Could not retrieve the profile picture");
    const contentType = response.headers.get("content-type")?.split(";")[0] ?? "";
    if (!IMAGE_TYPES.has(contentType))
      throw new InternalServerError("Profile picture storage returned an invalid image");
    return { content: Buffer.from(await response.arrayBuffer()), contentType };
  }
}
