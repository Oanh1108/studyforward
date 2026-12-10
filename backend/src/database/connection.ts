export interface Connection {
  url?: string;
  host?: string;
  port?: number;
  username?: string;
  password?: string;
  database?: string;
  ssl: boolean | { rejectUnauthorized: boolean };
}

/** Where the database is, from the environment: DATABASE_URL (hosted) or the DB_* values (local). */
export function connectionFromEnv(env: NodeJS.ProcessEnv = process.env): Connection {
  const isProduction = env.NODE_ENV === 'production' || !!env.DATABASE_URL;
  if (!env.DATABASE_URL && !env.DB_PASS) {
    // no password is written in the code: it comes from the environment (.env locally)
    throw new Error('Chưa đặt DB_PASS (hoặc DATABASE_URL) trong biến môi trường hoặc file .env.');
  }
  return env.DATABASE_URL
    ? { url: env.DATABASE_URL, ssl: { rejectUnauthorized: false } }
    : {
        host: env.DB_HOST || 'localhost',
        port: parseInt(env.DB_PORT || '5432', 10),
        username: env.DB_USER || 'postgres',
        password: env.DB_PASS,
        database: env.DB_NAME || 'toeic_db',
        ssl: isProduction ? { rejectUnauthorized: false } : false,
      };
}
