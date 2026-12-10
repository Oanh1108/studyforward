import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import pg from 'pg';

const PROD_API = (process.env.PROD_API_URL || 'https://studyforward.onrender.com').replace(/\/+$/, '');
const MAKE_PUBLIC = process.argv.includes('--public');

async function loadLocalVideos() {
  const client = new pg.Client(
    process.env.DATABASE_URL
      ? { connectionString: process.env.DATABASE_URL }
      : {
          host: process.env.DB_HOST || 'localhost',
          port: Number(process.env.DB_PORT || 5432),
          user: process.env.DB_USER || 'postgres',
          password: process.env.DB_PASS,
          database: process.env.DB_NAME || 'toeic_db',
        },
  );
  await client.connect();
  try {
    const res = await client.query(
      'SELECT title, kind, "testName", part, description, "youtubeId", "fileUrl", "coverUrl" FROM course_videos ORDER BY id ASC',
    );
    return res.rows;
  } finally {
    await client.end();
  }
}

async function getAdminToken() {
  if (process.env.PROD_ADMIN_TOKEN) return process.env.PROD_ADMIN_TOKEN.trim();

  let email = process.env.PROD_ADMIN_EMAIL || '';
  let password = process.env.PROD_ADMIN_PASS || '';

  if (!email || !password) {
    const rl = createInterface({ input, output });
    try {
      if (!email) email = (await rl.question('Email Admin trên production: ')).trim();
      if (!password) password = (await rl.question('Mật khẩu Admin trên production: ')).trim();
    } finally {
      rl.close();
    }
  }

  const res = await fetch(`${PROD_API}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.accessToken) {
    throw new Error(`Đăng nhập production thất bại (${res.status}): ${data?.message || 'Sai thông tin hoặc chưa Wake server'}`);
  }
  if (data?.user?.role !== 'admin') {
    throw new Error(`Tài khoản ${email} không phải Admin (role=${data?.user?.role}).`);
  }
  return data.accessToken;
}

async function api(path, token, method = 'GET', body) {
  const res = await fetch(`${PROD_API}/api/course-videos${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = Array.isArray(data?.message) ? data.message[0] : data?.message;
    throw new Error(`${method} ${path} -> ${res.status}: ${msg || 'Lỗi không xác định'}`);
  }
  return data;
}

async function main() {
  const localVideos = await loadLocalVideos();
  console.log(`Tìm thấy ${localVideos.length} video trong DB local.`);
  if (!localVideos.length) return;

  console.log(`Đang kết nối tới ${PROD_API}...`);
  const token = await getAdminToken();
  const existing = await api('', token);

  const keyOf = (v) => `${v.testName}::${v.title}::${v.youtubeId || v.fileUrl || ''}`;
  const seen = new Set(existing.map(keyOf));

  let created = 0;
  let skipped = 0;
  const pushedPlaylists = new Set();

  for (const v of localVideos) {
    pushedPlaylists.add(v.testName);
    if (seen.has(keyOf(v))) {
      skipped++;
      console.log(`- Bỏ qua (đã có): [${v.testName}] ${v.title}`);
      continue;
    }

    const payload = {
      title: v.title,
      kind: v.kind || 'test',
      testName: v.testName,
      part: Number(v.part ?? 0),
      description: v.description || '',
      ...(v.youtubeId ? { youtube: v.youtubeId } : {}),
      ...(v.fileUrl ? { fileUrl: v.fileUrl } : {}),
      ...(v.coverUrl ? { coverUrl: v.coverUrl } : {}),
    };

    await api('', token, 'POST', payload);
    created++;
    console.log(`+ Đã đẩy: [${v.testName}] ${v.title}`);
  }

  if (MAKE_PUBLIC && pushedPlaylists.size > 0) {
    const testNames = [...pushedPlaylists];
    await api('/access/bulk', token, 'PUT', { testNames, userId: 0, allowed: true });
    console.log(`Đã mở quyền xem công khai (EVERYONE) cho ${testNames.length} playlist.`);
  }

  console.log(`Hoàn tất! Đã tạo mới: ${created}, bỏ qua (trùng): ${skipped}.`);
}

main().catch((err) => {
  console.error('Lỗi:', err.message);
  process.exit(1);
});
