import { join } from 'node:path';
import { buildApp } from './app.ts';

const root = join(import.meta.dirname, '..');
const port = Number(process.env.PORT ?? 4500);
// Only this computer can connect by default: the admin page has no login.
const host = process.env.HOST ?? '127.0.0.1';

const app = await buildApp({
  dataDir: process.env.DATA_DIR ?? join(root, 'data'),
  webDir: join(root, 'dist'),
});
await app.listen({ port, host });
console.log(`Panel admin: http://127.0.0.1:${port}/admin`);
