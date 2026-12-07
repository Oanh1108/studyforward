/**
 * Ready-made videos a learner can start without finding a link first.
 *
 * Only ids and names live here: the video plays from YouTube and the captions are fetched when it is opened.
 * Before adding one, check that it can be embedded and has English captions written by a person
 * (automatic ones have no punctuation, so sentences cannot be cut properly).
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
];

export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** With no level picked, take one of each in turn so the first row offers something for everybody. */
export function pickVideos(level: Level | 'all', videos: LibraryVideo[] = LIBRARY): LibraryVideo[] {
  if (level !== 'all') return videos.filter((v) => v.level === level);
  const groups = LEVELS.map((l) => videos.filter((v) => v.level === l));
  const longest = Math.max(0, ...groups.map((g) => g.length));
  return Array.from({ length: longest }, (_, i) => groups.flatMap((g) => (g[i] ? [g[i]] : []))).flat();
}
