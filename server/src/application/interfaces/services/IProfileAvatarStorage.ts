export interface IProfileAvatarStorage {
  save(content: Buffer, contentType: string): Promise<string>;
  read(key: string): Promise<{ content: Buffer; contentType: string }>;
}
