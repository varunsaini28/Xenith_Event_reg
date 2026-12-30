export interface Storage {
  presignPut(key: string): Promise<string>;
  presignGet(key: string, ttlSeconds: number): Promise<string>;
  head(key: string): Promise<{ size?: number; contentType?: string }>;
  remove(key: string): Promise<unknown>;
}
