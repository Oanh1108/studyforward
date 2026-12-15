/**
 * Ready-made videos a learner can start without finding a link first.
 *
 * Only ids and names live here: the video plays from YouTube and the captions are fetched when it is opened.
 * Before adding one, check that it can be embedded and has English captions with punctuation, or sentences
 * cannot be cut properly. Captions written by a person are best; automatic ones only if they are punctuated
 * (true of many recent videos, not of older ones), and they may contain mistakes.
 */

/** CEFR levels. They are an estimate from the kind of programme and how fast it is spoken, not an official grading. */
export type Level = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';

export interface LibraryVideo {
  id: string;
  title: string;
  series: string;
  level: Level;
  seconds: number;
}

export const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1'];

const video = (series: string) => (level: Level, id: string, seconds: number, title: string): LibraryVideo => ({ id, title, series, level, seconds });

const conversations = video('BBC Easy English Conversations');
const realEasy = video('BBC Real Easy English');
const sixMinute = video('BBC 6 Minute English');
const weSpeak = video('BBC The English We Speak');
const tedEd = video('TED-Ed');
const ted = video('TED Talks');
const american = video('Learn American English');
const sunshine = video('Sunshine English');
const vietnamToday = video('Vietnam Today');

export const LIBRARY: LibraryVideo[] = [
  conversations('A1', 'I_tRSrPru94', 152, 'How to introduce yourself'),
  conversations('A1', 'wUF33157hYI', 247, 'Talking about likes and dislikes'),
  conversations('A1', 'bq6GBbh3uhU', 292, 'Talking about your daily routine'),
  conversations('A1', 'sMg4vj6ugSs', 193, 'Describing the weather'),
  conversations('A1', 'aiUGN3TDvw4', 161, 'Talking about activities'),

  conversations('A2', 'on_1sS6Ii8M', 300, 'Talking about your home town'),
  conversations('A2', 'yyClpj_GJDc', 301, 'Talking about your feelings'),
  conversations('A2', 'kTf0V4HyFtM', 288, 'What you did last weekend'),
  realEasy('A2', 'QBddNulwhKo', 319, 'Talking about seasons'),
  realEasy('A2', 'TL61VKkme14', 346, 'Talking about meetings'),

  sixMinute('B1', 'Y681hXWwhQY', 366, 'The benefits of doing nothing'),
  sixMinute('B1', 'YAsDeXcYyTg', 401, 'Scared to speak English?'),
  sixMinute('B1', '_5siHrpPnmw', 366, 'The health benefits of apples'),
  sixMinute('B1', 'pjFlVc-EDzc', 389, 'What to eat for a better night’s sleep'),
  weSpeak('B1', 'KZL4iPBSfEw', 170, 'Oomph'),

  tedEd('B2', 'dqONk48l5vY', 257, 'What would happen if you didn’t sleep?'),
  tedEd('B2', '9iMGFqMmUFs', 276, 'What would happen if you didn’t drink water?'),
  tedEd('B2', 'PSRJfaAYkW4', 306, 'How does your immune system work?'),
  tedEd('B2', 'f2O6mQkFiiw', 274, 'How to practice effectively'),
  tedEd('B2', 'WuyPuH9ojCE', 239, 'How stress affects your brain'),

  ted('C1', 'zAFcV7zuUDA', 173, 'How to tie your shoes'),
  ted('C1', 'Y6bbMQXQ180', 214, 'Secrets of success in 8 words'),
  ted('C1', 'NHopJHSlVo4', 190, 'Keep your goals to yourself'),

  american('A1', 'rXidsSt9Ss0', 560, 'Animals vocabulary, part 1'),
  american('A1', 'P0k0YkvnEYU', 543, 'Animals vocabulary, part 2'),
  american('A2', 'FUQxqd4tH6w', 547, 'Soccer vocabulary'),
  american('A2', 'PJwup45b0SA', 568, 'Basketball vocabulary'),
  american('A2', 'RmTqkz--A_U', 570, 'Nature vocabulary'),
  american('A2', 'QeDcEb-Xg00', 537, 'Ordering fast food'),
  american('A2', 'vXHp-LOau1w', 558, 'Taking a taxi'),
  american('A2', 'j7T5zLdgG7s', 533, 'House cleaning and chores'),
  american('B1', 'mhDw1RRZk3E', 540, 'At the checkout counter'),
  american('B1', 'Ov9gXUjp85c', 532, 'Hotel housekeeping'),
  american('B1', 'lemCTOfEFCY', 534, 'Booking a hotel'),
  american('B1', 'u9TUeUPX4dQ', 536, 'Hotel room service'),
  american('B1', 'cGfVlUdCBZI', 530, 'Complaining at a hotel'),
  american('B1', 'Pukc7mFi88Q', 523, 'At the nail salon'),
  american('B1', 'bQD2by1P5Rg', 532, 'At the beauty salon'),
  american('B1', 'p8D7jGzuVnM', 511, 'Massage and spa'),
  american('B1', 'wBUUUlybfgw', 520, 'Renting a car'),
  american('B1', '5P5F6wnyc5g', 520, 'Making an appointment'),
  american('B1', 'LQ3JyRl_wcE', 511, 'At the subway station'),
  american('B1', 'IgInI5SxODI', 526, 'Going on a cruise'),
  american('B2', 'SB3eOrUSUZQ', 517, 'Customer service'),
  american('B2', 'x68g4uli6cQ', 537, 'Talking to a real estate agent'),
  american('B2', '-OtSuxqjmxo', 540, 'A client meeting'),
  american('B2', 'WUuIn6vZ4H8', 540, 'Talking to a lawyer'),
  american('B2', 'fVKR4S4oFIQ', 527, 'Working as a massage therapist'),
  american('B2', 'AhFzEpqCc28', 516, 'University life'),
  american('B2', 'o6nKsbbDJtE', 505, 'Life as twins'),
  american('B2', '38FRdVLsmI4', 513, 'Life experiences'),
  american('B2', '2waCD4L58dY', 537, 'Gossip and rumours'),

  sunshine('A2', 'jVj0qiiZyhg', 1222, 'Fat wife – Part 1'),
  sunshine('A2', 'bEcMZwEJXpA', 1227, 'Fat wife – Part 2'),
  sunshine('A2', '57AUsXDe0XA', 1212, 'Fat wife – Part 3'),
  sunshine('A2', 'F44lUkc3eXU', 1155, 'Fat wife – Part 4'),
  sunshine('A2', 'vknfBMIp4Zk', 1225, 'Fat wife – Part 5'),
  sunshine('A2', 'RkV9ixrI_ao', 1213, 'Fat wife – Part 6'),
  sunshine('A2', 'E6OM5hIHO2U', 1144, 'Fat wife – Part 7'),
  sunshine('B1', 'w5us4uEQAt4', 1223, 'Secret billionaire – Part 2'),
  sunshine('B1', 'Gtrj8pUREUo', 1232, 'Secret billionaire – Part 3'),
  sunshine('B1', 'xCkpU5-jHGA', 1253, 'Beggar girl – Part 28'),

  vietnamToday('B2', 'w5Bv2s3fqkE', 164, 'Vietnamese banh mi captivates the Middle East'),
  vietnamToday('B2', 'YAv_-8tDfCE', 119, 'Football empowers women to dream'),
  vietnamToday('B2', '77kpT2rreUg', 119, 'Wooden supercars take craft village global'),
  vietnamToday('B2', 'GGBCasPSmqo', 190, 'AI boosts solopreneurship in Vietnam'),
  vietnamToday('B2', 'pjnQTIG1MmM', 188, 'Vietnam deepens its role in the global AI value chain'),
  vietnamToday('B2', 'kT4Tvdm96KI', 113, 'The ultimate gateway to natural wonders'),
  vietnamToday('B2', 'RzmH-pNhexY', 195, 'Hoi An heritage endures amid floods'),
  vietnamToday('B2', '8MkOT2gvKU8', 406, 'Hanoi promotes pho for UNESCO recognition'),
  vietnamToday('B2', '6couhDeKo30', 204, 'Nine-spurred chicken: from legend to livelihood'),
  vietnamToday('B2', 'YzdlW_SGLUc', 121, 'Street food wins over foreign visitors'),
  vietnamToday('B2', 'nOreCB84Y-o', 96, 'A modern airport to launch in December'),
  vietnamToday('B2', 'H_3w_OBq4wU', 212, 'The Sound of Vietnam goes to Eurovision Asia'),
  vietnamToday('B2', 'n3E32id0YKQ', 198, 'Music brings the U.S. Navy closer to Da Nang'),
  vietnamToday('B2', 'Fujmcy2W3fk', 148, 'The essence of highland smoked meat'),
  vietnamToday('B2', '4nbR407VtXE', 122, 'Hoi An adapts to the low tourism season'),
  vietnamToday('B2', 'r3rf9CvYvok', 143, 'Local produce drives agri-tourism'),
  vietnamToday('B2', 'qhN7cwwKKPw', 56, 'Vietnam Wild Live returns for season 2'),
  vietnamToday('B2', 'Leq__yE8Kz8', 576, 'The festive tray: soul of Tet'),
  vietnamToday('B2', '-A4K09SVeCk', 143, 'Music boosts tourism appeal in Da Lat'),
];

const edSheeran = video('Ed Sheeran');
const passenger = video('Passenger');
const coldplay = video('Coldplay');
const lukasGraham = video('Lukas Graham');
const wizKhalifa = video('Wiz Khalifa');

/** Songs are kept apart from LIBRARY so they appear only in the entertainment corner, not in the dictation library. */
export const MUSIC: LibraryVideo[] = [
  edSheeran('A2', '2Vv-BfVoq4g', 282, 'Perfect'),
  edSheeran('B1', 'nSDgHBxUbVQ', 274, 'Photograph'),
  passenger('A2', 'RBumgq5yVrA', 254, 'Let Her Go'),
  coldplay('A2', 'yKNxeF4KMsY', 272, 'Yellow'),
  coldplay('A2', 'k4V3Mo61fJM', 294, 'Fix You'),
  lukasGraham('B1', 'LHCob76kigA', 239, '7 Years'),
  wizKhalifa('B1', 'RgKAFK5djSk', 237, 'See You Again'),
];

/** What an admin changed about the library; the server keeps one row per video id (see the backend's LibraryVideo). */
export interface LibraryChange {
  id: string;
  title: string;
  series: string;
  level: string;
  seconds: number;
  hidden: boolean;
}

/** A video as the list shows it, with what the admin did to it. */
export interface ManagedVideo extends LibraryVideo {
  /** Left out of the learners' list. */
  hidden: boolean;
  /** Added by an admin (not one of the ready-made ones). */
  custom: boolean;
  /** A ready-made video the admin edited or hid. */
  changed: boolean;
}

/** The ready-made list with the admin's changes applied, then the videos the admin added. */
export function mergeLibrary(builtIn: LibraryVideo[], changes: LibraryChange[]): ManagedVideo[] {
  const byId = new Map(changes.map((c) => [c.id, c]));
  const known = new Set(builtIn.map((v) => v.id));
  const from = (c: LibraryChange): LibraryVideo => ({ id: c.id, title: c.title, series: c.series, level: c.level as Level, seconds: c.seconds });
  return [
    ...builtIn.map((v) => {
      const c = byId.get(v.id);
      return c ? { ...from(c), hidden: c.hidden, custom: false, changed: true } : { ...v, hidden: false, custom: false, changed: false };
    }),
    ...changes.filter((c) => !known.has(c.id)).map((c) => ({ ...from(c), hidden: c.hidden, custom: true, changed: false })),
  ];
}

/** "4:17", "4.17" or "257" as seconds; 0 when empty or not understood. */
export function parseDuration(text: string): number {
  const t = text.trim();
  const clockForm = t.match(/^(\d{1,3})[:.](\d{1,2})$/);
  if (clockForm) return Number(clockForm[1]) * 60 + Number(clockForm[2]);
  return /^\d+$/.test(t) ? Number(t) : 0;
}

export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** With no level picked, take one of each in turn so the first row offers something for everybody. */
export function pickVideos<T extends LibraryVideo = LibraryVideo>(level: Level | 'all', videos: T[] = LIBRARY as T[]): T[] {
  if (level !== 'all') return videos.filter((v) => v.level === level);
  const groups = LEVELS.map((l) => videos.filter((v) => v.level === l));
  const longest = Math.max(0, ...groups.map((g) => g.length));
  return Array.from({ length: longest }, (_, i) => groups.flatMap((g) => (g[i] ? [g[i]] : []))).flat();
}

/** Songs whose usual large thumbnail does not exist on YouTube. `zoom` cuts off the black bars of a film frame. */
export const COVERS: Record<string, { src: string; zoom?: boolean }> = {
  '2Vv-BfVoq4g': { src: 'https://i.ytimg.com/vi/2Vv-BfVoq4g/maxres1.jpg', zoom: true },
  nSDgHBxUbVQ: { src: 'https://i.ytimg.com/vi_webp/nSDgHBxUbVQ/maxresdefault.webp' },
};
