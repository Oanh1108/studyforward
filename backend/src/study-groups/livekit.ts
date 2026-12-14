import { JwtService } from '@nestjs/jwt';

/**
 * The live call runs on a LiveKit server (https://docs.livekit.io/home/get-started/authentication/). This server only
 * signs passes for it and takes people out; picture and sound never pass through here.
 */
const config = () => {
  const { LIVEKIT_URL: url, LIVEKIT_API_KEY: key, LIVEKIT_API_SECRET: secret } = process.env;
  return url && key && secret ? { url, key, secret } : null;
};

export const callEnabled = () => config() !== null;
export const roomName = (groupId: number) => `study-group-${groupId}`;

const jwt = new JwtService();
const sign = (claims: object, key: string, secret: string, subject: string) =>
  jwt.signAsync(claims, { secret, algorithm: 'HS256', issuer: key, subject, expiresIn: 300, notBefore: 0 });

/** A pass into one group's call, good for five minutes of joining. */
export async function joinPass(groupId: number, userId: number, name: string): Promise<{ url: string; token: string } | null> {
  const c = config();
  if (!c) return null;
  const video = { roomJoin: true, room: roomName(groupId), canPublish: true, canSubscribe: true };
  return { url: c.url, token: await sign({ name, video }, c.key, c.secret, String(userId)) };
}

async function roomService(method: 'RemoveParticipant' | 'DeleteRoom', groupId: number, body: object): Promise<void> {
  const c = config();
  if (!c) return;
  const video = { roomAdmin: true, roomCreate: true, room: roomName(groupId) };
  try {
    const token = await sign({ video }, c.key, c.secret, 'server');
    await fetch(`${c.url.replace(/^ws/, 'http').replace(/\/$/, '')}/twirp/livekit.RoomService/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // not in a call, or the call server is unreachable: the change in the group itself still stands
  }
}

export const removeFromCall = (groupId: number, userId: number) =>
  roomService('RemoveParticipant', groupId, { room: roomName(groupId), identity: String(userId) });
export const closeCall = (groupId: number) => roomService('DeleteRoom', groupId, { room: roomName(groupId) });
