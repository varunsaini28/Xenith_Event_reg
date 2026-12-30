import type { Config } from '../config/env.js';
// Private Supabase Storage bucket for payment screenshots (replaces S3).
import { createClient } from '@supabase/supabase-js';

export function supabaseStorage({ supabaseUrl, supabaseKey, bucket, maxUploadBytes }: Config) {
  const client = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const files = client.storage.from(bucket);
  const unwrap = <T>({ data, error }: { data: T; error: unknown }): NonNullable<T> => {
    if (error) throw error;
    return data as NonNullable<T>;
  };
  return {
    // Creates the bucket, or re-applies the private / size / type limits if it exists.
    async ensureBucket() {
      const options = { public: false, fileSizeLimit: maxUploadBytes, allowedMimeTypes: ['image/jpeg', 'image/png'] };
      const { error } = await client.storage.getBucket(bucket);
      const result = error ? await client.storage.createBucket(bucket, options) : await client.storage.updateBucket(bucket, options);
      if (result.error) throw result.error;
    },
    presignPut: async (key: string) => unwrap(await files.createSignedUploadUrl(key)).signedUrl,
    presignGet: async (key: string, ttl: number) => unwrap(await files.createSignedUrl(key, ttl)).signedUrl,
    async head(key: string) {
      const info = unwrap(await files.info(key));
      return { size: info.size ?? info.metadata?.size, contentType: info.contentType ?? info.metadata?.mimetype };
    },
    remove: async (key: string) => unwrap(await files.remove([key])),
  };
}
