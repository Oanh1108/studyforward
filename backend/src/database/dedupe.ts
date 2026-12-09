/** Anything that can run SQL: a pg Client, or a stand-in in tests. */
export interface SqlRunner {
  query(sql: string, params?: unknown[]): Promise<{ rows: Array<Record<string, unknown>>; rowCount?: number | null }>;
}

/**
 * Before the database is told that one account may save a video only once, the copies already there have to go,
 * or adding that rule fails and the server cannot start. Of each group of copies the one with the most practice
 * (then the newest) stays; the others are first copied into `user_video_lessons_removed_duplicates`, so nothing is lost.
 * Returns how many rows were removed. Safe to run on every start: with no copies it does nothing.
 */
export async function removeDuplicateVideoLessons(db: SqlRunner): Promise<number> {
  const exists = await db.query(`SELECT to_regclass('public.user_video_lessons') AS t`);
  if (!exists.rows[0]?.t) return 0;

  const duplicates = `
    SELECT id FROM (
      SELECT id, ROW_NUMBER() OVER (
        PARTITION BY "userId", "youtubeVideoId"
        ORDER BY "scoreTotal" DESC, "updatedAt" DESC, id DESC
      ) AS rank
      FROM user_video_lessons
    ) ranked WHERE rank > 1`;

  await db.query('BEGIN');
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS user_video_lessons_removed_duplicates (LIKE user_video_lessons)`);
    await db.query(`INSERT INTO user_video_lessons_removed_duplicates SELECT * FROM user_video_lessons WHERE id IN (${duplicates})`);
    const removed = await db.query(`DELETE FROM user_video_lessons WHERE id IN (${duplicates})`);
    await db.query('COMMIT');
    return removed.rowCount ?? 0;
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
}
