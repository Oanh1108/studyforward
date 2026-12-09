import type { Palette } from './palette';

export type HolidayMode =
  | 'auto'
  | 'default'
  | 'new_year_2027'
  | 'tet_2027'
  | 'womens_day_2027'
  | 'reunification_2027'
  | 'national_day_2027'
  | 'mid_autumn_2027'
  | 'teachers_day_2027'
  | 'christmas_2027';

export type HolidayParticle = 'blossom' | 'snow' | 'star' | 'rose' | 'leaf' | 'lantern' | 'sparkle';

export interface HolidayTheme2027 {
  id: Exclude<HolidayMode, 'auto' | 'default'>;
  name: string;
  shortName: string;
  /** ISO YYYY-MM-DD in 2027 */
  date: string;
  dateLabel: string;
  emoji: string;
  description: string;
  defaultGreeting: string;
  particle: HolidayParticle;
  particleColors: [string, string, string];
  /** Days before & after `date` when `auto` mode activates this holiday */
  windowDays: [number, number];
  /** The Color Hunt palette this holiday's colours come from; see paletteVars() in palette.ts. */
  palette: Palette;
}

export const HOLIDAYS_2027: HolidayTheme2027[] = [
  {
    id: 'new_year_2027',
    name: 'Tết Dương lịch 2027',
    shortName: 'Tết Dương lịch',
    date: '2027-01-01',
    dateLabel: '01/01/2027',
    emoji: '🎆',
    description: 'Pháo hoa kim tuyến vàng kim và sắc xanh hoàng gia mở đầu năm mới 2027.',
    defaultGreeting: 'Chúc mừng năm mới 2027 · Khởi đầu bứt phá tiếng Anh!',
    particle: 'sparkle',
    particleColors: ['#fbbf24', '#38bdf8', '#fde68a'],
    windowDays: [7, 3],
    /** https://colorhunt.co/palette/0b1849124d1ce4b028ebede3 */
    palette: {
      colors: ['#0b1849', '#124d1c', '#e4b028', '#ebede3'],
      roles: { deep: 0, brand: 0, accent: 2, light: 3 },
    },
  },
  {
    id: 'tet_2027',
    name: 'Tết Nguyên Đán Đinh Mùi 2027',
    shortName: 'Tết Đinh Mùi',
    date: '2027-02-06',
    dateLabel: '06/02/2027 (Mùng 1 Tết)',
    emoji: '🧧',
    description: 'Sắc đỏ son – vàng kim truyền thống, hoa đào hoa mai rơi, bao lì xì hái lộc và nhạc Xuân.',
    defaultGreeting: 'Đón Xuân Đinh Mùi 2027 · Khai xuân rạng rỡ!',
    particle: 'blossom',
    particleColors: ['#f783ac', '#fbbf24', '#f9a8c0'],
    windowDays: [70, 10],
    /** https://colorhunt.co/palette/8e1523ce4f2fe29b6af3b6b6 */
    palette: {
      colors: ['#8e1523', '#ce4f2f', '#e29b6a', '#f3b6b6'],
      roles: { deep: 0, brand: 0, accent: 2, light: 3 },
    },
  },
  {
    id: 'womens_day_2027',
    name: 'Quốc tế Phụ nữ 8/3',
    shortName: 'Lễ 8/3',
    date: '2027-03-08',
    dateLabel: '08/03/2027',
    emoji: '🌸',
    description: 'Tone hồng phấn dịu dàng cùng cánh hoa hồng rơi nhẹ tôn vinh phái đẹp.',
    defaultGreeting: 'Chúc mừng Quốc tế Phụ nữ 8/3 · Luôn rạng rỡ và tự tin!',
    particle: 'rose',
    particleColors: ['#f472b6', '#fb7185', '#fbcfe8'],
    windowDays: [10, 2],
    /** https://colorhunt.co/palette/cb7087edbecaffd6dcfff1e4 */
    palette: {
      colors: ['#cb7087', '#edbeca', '#ffd6dc', '#fff1e4'],
      roles: { deep: 0, brand: 0, accent: 1, light: 3 },
    },
  },
  {
    id: 'reunification_2027',
    name: 'Đại lễ 30/4 & Quốc tế Lao động 1/5',
    shortName: 'Lễ 30/4 – 1/5',
    date: '2027-04-30',
    dateLabel: '30/04 – 01/05/2027',
    emoji: '🇻🇳',
    description: 'Màu đỏ cờ Tổ quốc kết hợp hiệu ứng sao vàng lấp lánh mừng ngày Thống nhất.',
    defaultGreeting: 'Chào mừng Đại lễ 30/4 & Quốc tế Lao động 1/5!',
    particle: 'star',
    particleColors: ['#fbbf24', '#ef4444', '#fde047'],
    windowDays: [12, 3],
    /** https://colorhunt.co/palette/f5f5dcfbc02dff8f00c62828 */
    palette: {
      colors: ['#f5f5dc', '#fbc02d', '#ff8f00', '#c62828'],
      roles: { deep: 3, brand: 3, accent: 1, light: 0 },
    },
  },
  {
    id: 'national_day_2027',
    name: 'Quốc khánh Việt Nam 2/9',
    shortName: 'Quốc khánh 2/9',
    date: '2027-09-02',
    dateLabel: '02/09/2027',
    emoji: '🏛️',
    description: 'Sắc đỏ son và vàng thu Ba Đình trang trọng cùng sao vàng rực rỡ.',
    defaultGreeting: 'Chào mừng Quốc khánh 2/9 · Tự hào tiến bước!',
    particle: 'star',
    particleColors: ['#f59e0b', '#dc2626', '#fcd34d'],
    windowDays: [12, 3],
    /** https://colorhunt.co/palette/972828e45742eb7f31fcad38 */
    palette: {
      colors: ['#972828', '#e45742', '#eb7f31', '#fcad38'],
      roles: { deep: 0, brand: 0, accent: 3, light: 3 },
    },
  },
  {
    id: 'mid_autumn_2027',
    name: 'Tết Trung Thu 2027',
    shortName: 'Trung Thu',
    date: '2027-09-15',
    dateLabel: '15/09/2027 (15/8 Âm lịch)',
    emoji: '🏮',
    description: 'Ánh vàng trăng rằm tháng Tám, cam đèn lồng ấm áp và đốm sáng đêm thu.',
    defaultGreeting: 'Đêm hội Trăng Rằm · Trung Thu đoàn viên ấm áp!',
    particle: 'lantern',
    particleColors: ['#f59e0b', '#fb923c', '#fde047'],
    windowDays: [14, 2],
    /** https://colorhunt.co/palette/fef3e2f4ae52d4621a2a1a0e */
    palette: {
      colors: ['#fef3e2', '#f4ae52', '#d4621a', '#2a1a0e'],
      roles: { deep: 3, brand: 2, accent: 1, light: 0 },
    },
  },
  {
    id: 'teachers_day_2027',
    name: 'Ngày Nhà giáo Việt Nam 20/11',
    shortName: 'Lễ 20/11',
    date: '2027-11-20',
    dateLabel: '20/11/2027',
    emoji: '💐',
    description: 'Sắc cam hổ phách tri ân tri thức cùng lá vàng mùa thu rơi êm dịu.',
    defaultGreeting: 'Tri ân Ngày Nhà giáo Việt Nam 20/11 · Không ngừng học hỏi!',
    particle: 'leaf',
    particleColors: ['#f97316', '#eab308', '#fb923c'],
    windowDays: [12, 2],
    /** https://colorhunt.co/palette/1a4c59c18652e9c5a2ffeed9 */
    palette: {
      colors: ['#1a4c59', '#c18652', '#e9c5a2', '#ffeed9'],
      roles: { deep: 0, brand: 0, accent: 1, light: 3 },
    },
  },
  {
    id: 'christmas_2027',
    name: 'Giáng Sinh Noel 2027',
    shortName: 'Noel 2027',
    date: '2027-12-25',
    dateLabel: '25/12/2027',
    emoji: '🎄',
    description: 'Sắc xanh thông Noel – đỏ rượu vang ấm áp cùng hiệu ứng bông tuyết rơi nhẹ.',
    defaultGreeting: 'Merry Christmas 2027 · Giáng sinh an lành & ấm áp!',
    particle: 'snow',
    particleColors: ['#93c5fd', '#fca5a5', '#cbd5e1'],
    windowDays: [18, 3],
    /** https://colorhunt.co/palette/607456eee0ccba6a4c7b2525 */
    palette: {
      colors: ['#607456', '#eee0cc', '#ba6a4c', '#7b2525'],
      roles: { deep: 0, brand: 3, accent: 2, light: 1 },
    },
  },
];

export interface MusicTrack {
  id: string;
  title: string;
}

export interface SiteThemeConfig {
  mode: HolidayMode;
  musicEnabled: boolean;
  customGreeting: string;
  /** Admin's playlist per holiday. A holiday that is absent uses DEFAULT_MUSIC; an empty list means silence. */
  music?: Record<string, MusicTrack[]>;
  updatedAt?: string | null;
}

/** Built-in playlists, each video checked through YouTube's oEmbed (it exists and allows embedding). */
export const DEFAULT_MUSIC: Record<string, MusicTrack[]> = {
  tet_2027: [
    { id: 'fhpzeOe0TkI', title: 'Nhạc Tết Chill 2027 - Nhạc Xuân Chill Phát Tài' },
    { id: 'QMcQ3fdRwZk', title: 'Tết Ơi Tết À - Nhạc Xuân Chill' },
    { id: 'gOtfJ151ue4', title: 'Tết Đong Đầy - KHOA x Kay Tran x Duck V' },
    { id: 'jCcJoH1tCII', title: 'Tuyển Tập Nhạc Xuân Chill Đinh Mùi' },
    { id: '6vvwNEDK1wo', title: 'Top 15 Bản Nhạc Xuân EDM Chào Xuân Đinh Mùi' },
    { id: 'JJpicddSfc4', title: 'LK Nhạc Xuân 2027 Remix Nghe Là Thấy Tết' },
    { id: '7QJG2dYNAwA', title: 'Nhạc Xuân 2027 EDM Đón Tết Nguyên Đán' },
    { id: 'MP-GA1oc4Qg', title: 'LK Nhạc Xuân 2027 Remix - Mee Remix' },
    { id: 'Uwd2Vyu3RFs', title: 'Tuyển Tập Nhạc Xuân Remix - Xuân Muzik' },
  ],
  new_year_2027: [
    { id: 'QPS67LWkxsI', title: 'Nhạc Xuân 2027 Remix - Đón Giao Thừa Happy New Year' },
    { id: 'WFjAmnMT1hE', title: 'Nhạc Xuân Chill 2027 - EDM Nhẹ Nhàng Cực Chill' },
  ],
  womens_day_2027: [
    { id: 'lA974Lb-k9o', title: 'Chúc Mừng Quốc Tế Phụ Nữ 8/3 - Nhạc Tình Yêu Hay Nhất' },
    { id: '5h8wdwKyeDM', title: 'Xinh Tươi 8-3 - Bài hát tặng chị em' },
    { id: '4gYmqwx6uEc', title: 'Nhạc Mừng Ngày 8-3 - Tựa Bờ Vai Anh' },
    { id: 's8UZjMeQ8go', title: 'Nhạc Tình Yêu Ngọt Ngào - Quốc Tế Phụ Nữ 8/3' },
  ],
  reunification_2027: [
    { id: 'w1UBuEpstWE', title: 'Playlist Nhạc Cách Mạng 30/4 Remix' },
    { id: 'qYMk4OeUiXg', title: 'Hào Khí Việt Nam Remix - Nhạc 30/4 Hào Hùng' },
    { id: '007zMXweV88', title: 'Nhạc Cách Mạng 30/4 Remix' },
  ],
  national_day_2027: [
    { id: 'vNZZBSKO7oY', title: 'Nhạc Quốc Khánh 2/9 Remix - Nhạc Đỏ Remix' },
    { id: 'vHE3R5EHp6Q', title: 'Tuyển Chọn Nhạc Đỏ Cách Mạng 02/9' },
    { id: 'roZyfxPCukM', title: 'Nhạc Quốc Khánh 2/9 Remix - Nhạc Đỏ Yêu Nước' },
    { id: 'v8HxbZNLXJo', title: 'Playlist Nhạc Quốc Khánh 2/9 Hay Nhất' },
  ],
  mid_autumn_2027: [
    { id: 'd85JV7nElQA', title: 'Rước Đèn Trung Thu, Thùng Thình Thùng Thình' },
    { id: 'uzvfEDuXmC4', title: 'Thùng thình, Rước đèn ông sao, Bé vui trung thu' },
    { id: 'pkmEvkmPVhQ', title: 'Nhạc Trung Thu Rước Đèn Cá Chép, Đèn Ông Sao' },
    { id: 'pCiE7PDW9QU', title: 'LK Nhạc Trung Thu Hay Nhất - Rước Đèn Tháng Tám' },
  ],
  teachers_day_2027: [
    { id: 'K59OEV38sxU', title: 'Bản Giao Hưởng Người Thầy - Album Nhạc 20/11' },
    { id: '98hIpgx_LQg', title: 'Nhạc 20/11 - Mái Trường Và Kỷ Niệm' },
    { id: 'pHq6RPEpkTQ', title: 'Tuyển tập những bài hát hay về thầy cô giáo 20/11' },
    { id: 'eHNmRZMvhnM', title: 'Liên Khúc Cám Ơn Thầy Cô 20/11' },
  ],
  christmas_2027: [
    { id: 'zncNI0ngpR4', title: 'TOP 10 Nhạc Noel Remix Sôi Động Merry Christmas' },
    { id: 'R8uoDWfchoU', title: 'LK Nhạc Giáng Sinh Xưa Bất Hủ' },
    { id: 'XvaqtF88_fg', title: 'Nhạc Thánh Ca Giáng Sinh Chọn Lọc' },
  ],
};

/** The playlist a holiday plays: the Admin's own if he set one, otherwise the built-in one. */
export function tracksFor(holidayId: string, config?: Pick<SiteThemeConfig, 'music'> | null): MusicTrack[] {
  const custom = config?.music?.[holidayId];
  return custom ?? DEFAULT_MUSIC[holidayId] ?? [];
}

export const SITE_THEME_CACHE_KEY = 'sf:site-theme';
const LEGACY_TET_KEY = 'dashboard:tet-theme';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'production' ? 'https://studyforward.onrender.com' : 'http://localhost:3002')
).replace(/\/+$/, '');

function dayDiff(targetIso: string, now: Date): number {
  const [y, m, d] = targetIso.split('-').map(Number);
  const targetUtc = Date.UTC(y, m - 1, d);
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((targetUtc - todayUtc) / 86_400_000);
}

/** Formats countdown or active greeting for a 2027 holiday. */
export function holidayStatusText(holiday: HolidayTheme2027, now: Date, customGreeting?: string): string {
  if (customGreeting && customGreeting.trim()) return customGreeting.trim();
  const days = dayDiff(holiday.date, now);
  if (days > 0 && days <= 90) return `Còn ${days} ngày đến ${holiday.name}`;
  if (days === 0) return `Hôm nay · ${holiday.defaultGreeting}`;
  return holiday.defaultGreeting;
}

/** Resolves which holiday theme should currently render given Admin's chosen mode. */
export function resolveActiveHoliday(mode: HolidayMode, now: Date): HolidayTheme2027 | null {
  if (mode === 'default') return null;
  if (mode !== 'auto') {
    return HOLIDAYS_2027.find((h) => h.id === mode) ?? null;
  }
  for (const h of HOLIDAYS_2027) {
    const daysUntil = dayDiff(h.date, now);
    const [before, after] = h.windowDays;
    if (daysUntil <= before && daysUntil >= -after) {
      return h;
    }
  }
  return null;
}

export function readCachedSiteTheme(): SiteThemeConfig {
  if (typeof window === 'undefined') {
    return { mode: 'auto', musicEnabled: true, customGreeting: '' };
  }
  try {
    const raw = window.localStorage.getItem(SITE_THEME_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SiteThemeConfig>;
      return {
        mode: (parsed.mode as HolidayMode) || 'auto',
        musicEnabled: parsed.musicEnabled !== false,
        customGreeting: typeof parsed.customGreeting === 'string' ? parsed.customGreeting : '',
        music: parsed.music && typeof parsed.music === 'object' ? parsed.music : undefined,
        updatedAt: parsed.updatedAt ?? null,
      };
    }
    if (window.localStorage.getItem(LEGACY_TET_KEY) === 'off') {
      return { mode: 'default', musicEnabled: true, customGreeting: '' };
    }
  } catch {
    /* ignore */
  }
  return { mode: 'auto', musicEnabled: true, customGreeting: '' };
}

export function writeCachedSiteTheme(cfg: SiteThemeConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SITE_THEME_CACHE_KEY, JSON.stringify(cfg));
    window.localStorage.setItem(LEGACY_TET_KEY, cfg.mode === 'default' ? 'off' : 'on');
    window.dispatchEvent(new Event('tet-theme-change'));
  } catch {
    /* ignore */
  }
}

export async function fetchPublicSiteTheme(): Promise<SiteThemeConfig> {
  const res = await fetch(`${API_BASE}/api/site-theme`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to fetch site theme');
  const data = (await res.json()) as SiteThemeConfig;
  writeCachedSiteTheme(data);
  return data;
}

export async function updateAdminSiteTheme(
  input: Partial<Pick<SiteThemeConfig, 'mode' | 'musicEnabled' | 'customGreeting' | 'music'>>,
): Promise<SiteThemeConfig> {
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken')
      : null;
  const res = await fetch(`${API_BASE}/api/admin/site-theme`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || 'Không lưu được cấu hình chủ đề.');
  }
  const saved = (await res.json()) as SiteThemeConfig;
  writeCachedSiteTheme(saved);
  return saved;
}

/** Asks the server about a YouTube link before it is added: it must exist and allow embedding. */
export async function lookupYoutubeForAdmin(url: string): Promise<{ id: string; title: string; author: string }> {
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken')
      : null;
  const res = await fetch(`${API_BASE}/api/admin/youtube-info?url=${encodeURIComponent(url)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.message || 'Không kiểm tra được video này.');
  return body;
}
