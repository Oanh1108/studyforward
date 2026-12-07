/** Which account the practice data kept in this browser belongs to. */

interface Storage {
  getItem(key: string): string | null;
}

/** The signed-in user's id as text, or "" when nobody is signed in. */
export function currentOwner(local: Storage, session: Storage): string {
  try {
    const user = JSON.parse(local.getItem('user') ?? session.getItem('user') ?? 'null') as { id?: number | string } | null;
    return user?.id === undefined || user.id === null ? '' : String(user.id);
  } catch {
    return '';
  }
}
