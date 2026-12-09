const DEV_SECRET = 'toeic_master_super_secret_key_change_in_production';

/**
 * The key that signs login tokens. In production it must be set: a fallback written in the code
 * would let anybody who reads the code forge an admin token.
 */
export function jwtSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = env.JWT_SECRET?.trim();
  if (!secret) {
    if (env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET chưa được đặt. Đặt một chuỗi bí mật dài, ngẫu nhiên trước khi chạy production.');
    }
    return DEV_SECRET;
  }
  if (env.NODE_ENV === 'production' && secret === DEV_SECRET) {
    // Changing it would sign everybody out, so it only warns: replace it at a quiet moment.
    console.warn('[security] JWT_SECRET đang dùng giá trị mẫu có trong mã nguồn. Hãy đổi sang chuỗi ngẫu nhiên.');
  }
  return secret;
}
