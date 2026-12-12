/**
 * Storage for video files picked from a computer. The file goes from the browser straight to Vercel Blob (the API
 * server cannot keep uploads); this route only hands an admin the permission to do that, and removes files again.
 */
import { del } from '@vercel/blob';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { AUDIO_TYPES, COVER_TYPES, FILE_TYPES, MAX_AUDIO_BYTES, MAX_COVER_BYTES, MAX_FILE_BYTES, MAX_UPLOAD_BYTES, VIDEO_TYPES, isOwnUpload } from '@/lib/courses/videos';
import { errorMessage } from '@/lib/errors';

import { API_BASE } from '@/lib/apiBase';
import { COOKIE_SESSION_TOKEN } from '@/lib/authToken';

/** Asks the API server who is calling: by the token if the page sent a real one, otherwise by the login cookie that came with the request. */
async function isAdmin(token: string | null, cookie: string | null): Promise<boolean> {
  const headers: Record<string, string> = {};
  if (token && token !== COOKIE_SESSION_TOKEN) headers.Authorization = `Bearer ${token}`;
  else if (cookie) headers.cookie = cookie;
  if (!headers.Authorization && !headers.cookie) return false;
  try {
    const res = await fetch(`${API_BASE}/api/auth/me`, { headers, cache: 'no-store' });
    if (!res.ok) return false;
    const user = (await res.json()) as { role?: string };
    return user.role?.toLowerCase() === 'admin';
  } catch {
    return false;
  }
}

/** Whether uploading is set up on this server. */
export function GET() {
  return Response.json({ enabled: !!process.env.BLOB_READ_WRITE_TOKEN });
}

export async function POST(request: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return Response.json({ error: 'Chưa cấu hình kho lưu video.' }, { status: 503 });
  try {
    const body = (await request.json()) as HandleUploadBody;
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (!(await isAdmin(clientPayload, request.headers.get('cookie')))) throw new Error('Chỉ quản trị viên được tải video lên.');
        if (pathname.startsWith('course-covers/')) return { allowedContentTypes: COVER_TYPES, maximumSizeInBytes: MAX_COVER_BYTES, addRandomSuffix: true };
        if (pathname.startsWith('library-audio/')) return { allowedContentTypes: AUDIO_TYPES, maximumSizeInBytes: MAX_AUDIO_BYTES, addRandomSuffix: true };
        if (pathname.startsWith('library-files/')) return { allowedContentTypes: FILE_TYPES, maximumSizeInBytes: MAX_FILE_BYTES, addRandomSuffix: true };
        if (!pathname.startsWith('course-videos/')) throw new Error('Đường dẫn không hợp lệ.');
        return { allowedContentTypes: VIDEO_TYPES, maximumSizeInBytes: MAX_UPLOAD_BYTES, addRandomSuffix: true };
      },
    });
    return Response.json(result);
  } catch (error) {
    return Response.json({ error: errorMessage(error, 'Không tải lên được.') }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? null;
  if (!(await isAdmin(token, request.headers.get('cookie')))) return Response.json({ error: 'Không có quyền.' }, { status: 403 });
  const url = new URL(request.url).searchParams.get('url');
  if (!isOwnUpload(url)) return Response.json({ error: 'Không phải file đã tải lên.' }, { status: 400 });
  try {
    await del(url!);
    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: errorMessage(error, 'Không xóa được file.') }, { status: 500 });
  }
}
