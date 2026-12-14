/** A link that brings a friend to the room, or straight to the place the sender is studying in. */
export function inviteLink(origin: string, mode?: string): string {
  return mode ? `${origin}/flights?place=${mode}&invite=1` : `${origin}/community?invite=1`;
}

/** The link to a private group; opening it asks to be let in, it does not let anyone in by itself. */
export function groupLink(origin: string, code: string): string {
  return `${origin}/community?group=${encodeURIComponent(code)}&invite=1`;
}

/**
 * Where to send a logged-out visitor. Only an invitation is carried through the login page; any other page goes to
 * the plain login, so signing out never leaves a return address behind for the next person.
 */
export function loginPath(pathname: string, search: string): string {
  if (!new URLSearchParams(search).has('invite')) return '/login';
  return `/login?redirect=${encodeURIComponent(pathname + search)}`;
}
