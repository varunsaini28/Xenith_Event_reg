// Copies screenshots downloaded from S3 into the Supabase bucket, keeping the same keys.
//   aws s3 sync s3://YOUR-BUCKET/payments ./s3-dump/payments
//   node scripts/import-files.js ./s3-dump
import 'dotenv/config';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const root = process.argv[2];
if (!root) throw new Error('usage: node scripts/import-files.js <folder containing payments/>');
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_BUCKET = 'payments' } = process.env;
const files = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }).storage.from(SUPABASE_BUCKET);

let ok = 0;
let failed = 0;
for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const path = join(entry.parentPath, entry.name);
  const key = relative(root, path).split(sep).join('/');
  const contentType = key.endsWith('.png') ? 'image/png' : 'image/jpeg';
  const { error } = await files.upload(key, await readFile(path), { contentType, upsert: true });
  if (error) {
    failed++;
    console.error(key, error.message);
  } else ok++;
}
console.log(`uploaded ${ok}, failed ${failed}`);
process.exit(failed ? 1 : 0);
