export interface IProfileAvatarStorage {
  save(content: Buffer, contentType: string): Promise<string>;
}
