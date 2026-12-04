import { createHash } from "node:crypto";
import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { TokenService } from "@infrastructure/services/jwt/jwt.token.service.ts";
import { MongoUserRepository } from "@infrastructure/repositories/user.repository.ts";
import { ClinicRepository } from "@infrastructure/repositories/clinic.repository.ts";
import { UserStatus } from "@domain/enum/user-statues.enum.ts";
import { Role } from "@domain/value-objects/Role.ts";
import { canAccessClinicStatus } from "@domain/policies/clinic-access.policy.ts";
import type { NotificationDTO } from "@application/dto/notification/notification.dto.ts";
import { logger } from "@infrastructure/logger/logger.ts";

type Client = { socket: Duplex; alive: boolean; buffer: Buffer };

/** Small dependency-free WebSocket hub for one-way authenticated notification events. */
export class NotificationSocketHub {
  private readonly clients = new Map<string, Set<Client>>();
  private heartbeat: NodeJS.Timeout | null = null;
  private readonly tokens = new TokenService();
  private readonly users = new MongoUserRepository();
  private readonly clinics = new ClinicRepository();

  attach(server: Server): void {
    server.on("upgrade", (request, socket) => {
      if (
        new URL(request.url ?? "/", "http://localhost").pathname !==
        "/ws/notifications"
      )
        return;
      void this.accept(request, socket);
    });
    this.heartbeat = setInterval(() => {
      for (const clients of this.clients.values()) {
        for (const client of clients) {
          if (!client.alive) {
            client.socket.destroy();
            continue;
          }
          client.alive = false;
          this.sendFrame(client.socket, 0x9, Buffer.alloc(0));
        }
      }
    }, 30_000);
    this.heartbeat.unref();
  }

  publish(userId: string, notification: NotificationDTO): void {
    const clients = this.clients.get(userId);
    if (!clients) return;
    const message = Buffer.from(
      JSON.stringify({ type: "notification", data: notification }),
    );
    for (const client of clients) {
      if (client.socket.destroyed || client.socket.writableLength > 1_000_000) {
        client.socket.destroy();
        continue;
      }
      this.sendFrame(client.socket, 0x1, message);
    }
  }

  close(): void {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
    for (const clients of this.clients.values())
      for (const client of clients) client.socket.destroy();
    this.clients.clear();
  }

  private async accept(
    request: IncomingMessage,
    socket: Duplex,
  ): Promise<void> {
    const origin = request.headers.origin;
    const allowedOrigin = process.env.CLIENT_URL
      ? new URL(process.env.CLIENT_URL).origin
      : null;
    const key = request.headers["sec-websocket-key"];
    if (
      !origin ||
      (allowedOrigin && origin !== allowedOrigin) ||
      typeof key !== "string" ||
      request.headers["sec-websocket-version"] !== "13"
    ) {
      socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    const token = this.cookie(request.headers.cookie, "accessToken");
    if (!token) {
      socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    try {
      const payload = this.tokens.verifyAccessToken(token);
      const user = await this.users.findById(payload.sub);
      if (!user || user.status !== UserStatus.ACTIVE)
        throw new Error("Inactive user");
      if (user.role !== Role.PATIENT && user.role !== Role.SUPER_ADMIN) {
        if (!user.clinicId) throw new Error("Clinic is unavailable");
        const clinic = await this.clinics.findById(user.clinicId);
        if (!clinic || !canAccessClinicStatus(user.role, clinic.status))
          throw new Error("Clinic is unavailable");
      }
      const accept = createHash("sha1")
        .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
        .digest("base64");
      socket.write(
        [
          "HTTP/1.1 101 Switching Protocols",
          "Upgrade: websocket",
          "Connection: Upgrade",
          `Sec-WebSocket-Accept: ${accept}`,
          "\r\n",
        ].join("\r\n"),
      );
      const client: Client = { socket, alive: true, buffer: Buffer.alloc(0) };
      const list = this.clients.get(user.id) ?? new Set<Client>();
      list.add(client);
      this.clients.set(user.id, list);
      socket.on("data", (chunk: Buffer) => this.consume(client, chunk));
      socket.on("close", () => this.remove(user.id, client));
      socket.on("error", (error: Error) => {
        logger.debug(`Notification WebSocket closed: ${error.message}`);
        this.remove(user.id, client);
      });
    } catch {
      socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
      socket.destroy();
    }
  }

  private consume(client: Client, chunk: Buffer): void {
    client.buffer = Buffer.concat([client.buffer, chunk]);
    while (client.buffer.length >= 2) {
      const first = client.buffer[0]!;
      const second = client.buffer[1]!;
      let length = second & 0x7f;
      let offset = 2;
      if (length === 126) {
        if (client.buffer.length < 4) return;
        length = client.buffer.readUInt16BE(2);
        offset = 4;
      } else if (length === 127) {
        if (client.buffer.length < 10) return;
        const size = client.buffer.readBigUInt64BE(2);
        if (size > 65536n) {
          client.socket.destroy();
          return;
        }
        length = Number(size);
        offset = 10;
      }
      const masked = (second & 0x80) !== 0;
      if (!masked) {
        client.socket.destroy();
        return;
      }
      if (client.buffer.length < offset + 4 + length) return;
      const mask = client.buffer.subarray(offset, offset + 4);
      offset += 4;
      const payload = Buffer.from(
        client.buffer.subarray(offset, offset + length),
      );
      for (let i = 0; i < payload.length; i++)
        payload[i] = payload[i]! ^ mask[i % 4]!;
      client.buffer = client.buffer.subarray(offset + length);
      const opcode = first & 0x0f;
      if (opcode === 0x8) {
        this.sendFrame(client.socket, 0x8, payload);
        client.socket.end();
        return;
      }
      if (opcode === 0x9) this.sendFrame(client.socket, 0xa, payload);
      if (opcode === 0xa) client.alive = true;
      if (client.buffer.length > 65_536) {
        client.socket.destroy();
        return;
      }
    }
  }

  private sendFrame(socket: Duplex, opcode: number, payload: Buffer): void {
    const length = payload.length;
    let header: Buffer;
    if (length < 126) {
      header = Buffer.from([0x80 | opcode, length]);
    } else if (length <= 0xffff) {
      header = Buffer.alloc(4);
      header[0] = 0x80 | opcode;
      header[1] = 126;
      header.writeUInt16BE(length, 2);
    } else {
      header = Buffer.alloc(10);
      header[0] = 0x80 | opcode;
      header[1] = 127;
      header.writeBigUInt64BE(BigInt(length), 2);
    }
    socket.write(Buffer.concat([header, payload]));
  }

  private cookie(header: string | undefined, name: string): string | null {
    const value = header
      ?.split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${name}=`))
      ?.slice(name.length + 1);
    try {
      return value ? decodeURIComponent(value) : null;
    } catch {
      return null;
    }
  }

  private remove(userId: string, client: Client): void {
    const clients = this.clients.get(userId);
    clients?.delete(client);
    if (clients?.size === 0) this.clients.delete(userId);
  }
}

export const notificationSocketHub = new NotificationSocketHub();
