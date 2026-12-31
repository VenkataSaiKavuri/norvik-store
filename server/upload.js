// Admin photo upload without a file system: the picture is kept in the browser database and served
// back as a data URL. Registered before admin.js so that this route is matched first.
import { router } from './api.js';
import { all, run } from './db.js';
import { bad, randomToken } from './util.js';

const TABLE = 'CREATE TABLE IF NOT EXISTS uploads (path TEXT PRIMARY KEY, data TEXT NOT NULL)';
const SIGNATURES = { png: (b) => b.startsWith('\x89PNG'), jpeg: (b) => b.startsWith('\xff\xd8'), webp: (b) => b.slice(8, 12) === 'WEBP' };

router.add('POST', '/api/admin/upload', ({ body }) => {
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.data || ''));
  if (!m) throw bad('Please upload a JPG, PNG or WebP image');
  if ((m[2].length * 3) / 4 > 4 * 1024 * 1024) throw bad('Images must be under 4 MB');
  if (!SIGNATURES[m[1]](atob(m[2].slice(0, 16)))) throw bad('That file does not look like a valid image');
  const path = `/uploads/u-${randomToken(6)}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
  run(TABLE);
  run('INSERT INTO uploads (path, data) VALUES (?, ?)', path, body.data);
  return { url: path };
}, 'admin');

export function listUploads() {
  run(TABLE);
  return all('SELECT path, data FROM uploads');
}
