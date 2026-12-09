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

/** Built-in playlists: for each holiday the most-viewed matching videos on YouTube (picked 09/12/2026), each checked through oEmbed (it exists and allows embedding). */
export const DEFAULT_MUSIC: Record<string, MusicTrack[]> = {
  tet_2027: [
    { id: 'gOtfJ151ue4', title: "Tết Đong Đầy | KHOA x Kay Tran x Duck V | HOMIE BOIZ OFFICIAL" },
    { id: '_LxSXitlzaU', title: "Liên Khúc Nhạc Xuân Quý Mão 2023 | Lưu Ánh Loan ft Khưu Huy Vũ, Ân Thiên Vỹ, Lưu Chí Vỹ..." },
    { id: 'D7IdVRly8AM', title: "Nhạc Tết 2027 Remix, Top 15 Bản Nhạc Xuân EDM Hay Nhất Nghe Là Thấy Tết - Chào Xuân Đinh Mùi 2027" },
    { id: 'fe_UGPCeZIc', title: "KÌA TẾT ĐANG SANG - NHƯ BEE x SINIKE x (Prod DINHLONG) | Giờ thì nhấc ly lên bạn ơi..." },
    { id: 'HEblLwDSBSE', title: "Tết Ta Về - Nhạc Tết 2026 | Đông Nhi, Jun Phạm, Bùi Công Nam, Khoai Lang Thang, CONGB | Official MV" },
    { id: '7oljK-tJkyo', title: "TUYỂN TẬP NHẠC TẾT BÙI CÔNG NAM 2025" },
    { id: 'WFjAmnMT1hE', title: "Nhạc Xuân Chill 2027 - Nhạc Tết EDM Tik Tok Htrol Nhẹ Nhàng Cực Chill - Ngày Xuân Long Phụng Sum Vầy" },
    { id: 'fzHkUHdrQPM', title: "Tuyển Tập Nhạc Tết Lofi Chill 2026 - Phố Xuân - Nhạc Xuân Chill Nghe Là Thấy Tết Cận Kề" },
  ],
  new_year_2027: [
    { id: '3Uo0JAUWijM', title: "ABBA - Happy New Year (Video)" },
    { id: 'Thf6-faRGI4', title: "VIRAL CLIP - MỘT NĂM MỚI BÌNH AN | SƠN TÙNG M-TP" },
    { id: 'fMskPmI4tp0', title: "Tết Bình An Remix, Hana Cẩm Tiên, Đại Mèo | Một Năm Cũ Đã Qua Cùng Nhau Đón Năm Mới Bình An Muôn Nhà" },
    { id: '_5cUW112Haw', title: "SƠN TÙNG M-TP | TIGER REMIX COUNTDOWN STAGE | 2021" },
    { id: '8IouGCP52_Y', title: "Happy New Year | Nhạc Xuân Remix|Trịnh Thăng Bình x Thái Trinh x Khánh Ngọc | Nhạc Tết Bính Ngọ 2026" },
    { id: 'uy6wi7MRwP8', title: "LK Nhạc Xuân 2026 Remix - Nhạc Tết 2026 Remix Hay Nhất Việt Nam, Chúc mừng năm mới - KHÔNG QUẢNG CÁO" },
  ],
  womens_day_2027: [
    { id: 'D-6JDufCJ1Y', title: "Đoàn Thúy Trang - Tình Yêu Màu Nắng (feat. Big Daddy) (Official Music Video)" },
    { id: 'f-VsoLm4i5c', title: "Từng Ngày Yêu Em / buitruonglinh" },
    { id: 'VHjMJeLsI0o', title: "Bật Tình Yêu Lên - Hòa Minzy x Tăng Duy Tân | MV Lyrics" },
    { id: '0R8IbpKXavM', title: "MIN - TRÊN TÌNH BẠN DƯỚI TÌNH YÊU | OFFICIAL MUSIC VIDEO" },
  ],
  reunification_2027: [
    { id: 'qaVjA4a9O7w', title: "Thịnh Vượng Việt Nam Sáng Ngời / buitruonglinh" },
    { id: 'biDND2XkDzM', title: "Bác Đang Cùng Chúng Cháu Hành Quân - Sim Nông I Nhạc Cách Mạng Hào Hùng Bất Hủ I Mừng Đại Lễ 30-4" },
    { id: 's8KaaDkRcBM', title: "Nhạc Đỏ Sôi Động Hay Nhất - LK Nhạc Đỏ Cách Mạng Hay Nhất Mọi Thời Đại | NGHE LẠI SỞN DA GÀ" },
    { id: 'slspon7PzXU', title: "ĐỐT Cháy sân khấu bằng ca khúc BÀI CA THỐNG NHẤT - BÙI THÚY ft TRANG DUNG [MV 4K]" },
    { id: 'IdaFVIrmaqw', title: "NSND Tạ Minh Tâm, Phương Mỹ Chi, Double2T hòa giọng trong Lễ Kỷ niệm 50 năm thống nhất đất nước" },
    { id: 'XsbtP2bTfNw', title: "Đường Lên Phía Trước Remix Hay Nhất - Tiến Minh x H2O - Nhạc Cách Mạng 30/4 Remix" },
    { id: 'w1UBuEpstWE', title: "Playlist Nhạc Cách Mạng 30/4 Remix - Kỷ Niệm 50 Năm Giải Phóng Miền Nam - Nhạc Diễu Binh 2025" },
    { id: 'wp3WC2Ox53k', title: "Nữ Chiến Sĩ Gây Sốt Khi Cất Tiếng Hát Mừng GIẢI PHÓNG MIỀN NAM 30/4 | Nhạc Cách Mạng Hay Nhất" },
  ],
  national_day_2027: [
    { id: 'I2Cqm-_dWLk', title: "TỰ HÀO MÀU ÁO LÍNH - THÁI HỌC x LONG HỌ HUỲNH (Official MV) Ngoài tình yêu em anh còn tình yêu nước" },
    { id: 'qaVjA4a9O7w', title: "Thịnh Vượng Việt Nam Sáng Ngời / buitruonglinh" },
    { id: 'vSHLQHaMkx8', title: "VIỆT NAM - TỰ HÀO TIẾP BƯỚC TƯƠNG LAI - TÙNG DƯƠNG x @nguyenvanchungmusic | OFFICIAL MUSIC VIDEO" },
    { id: 'Buon-4vkZAI', title: "Liên khúc \"Thịnh Vượng Việt Nam Sáng Ngời\" | Khối Văn nghệ sĩ Việt Nam | Quốc Khánh 2/9" },
    { id: 's8KaaDkRcBM', title: "Nhạc Đỏ Sôi Động Hay Nhất - LK Nhạc Đỏ Cách Mạng Hay Nhất Mọi Thời Đại | NGHE LẠI SỞN DA GÀ" },
    { id: 'tg8rBNPRqaU', title: "NHỮNG BÀI HÁT HAY VỀ TÌNH YÊU QUÊ HƯƠNG VIỆT NAM | KỶ NIỆM CÁCH MẠNG THÁNG TÁM VÀ QUỐC KHÁNH 02/9" },
    { id: 'k_VH3pDUC-g', title: "[FULL 4K] \"Tổ Quốc Trong Tim\" Full Concert Quốc Gia tại Hà Nội | Kỷ Niệm 80 Năm Quốc Khánh 2/9" },
    { id: 'Fak4b2xRkRc', title: "VIỆT NAM TRONG TÔI LÀ - YẾN LÊ || Official Lyric Video" },
  ],
  mid_autumn_2027: [
    { id: 'sNFp_KRhLE0', title: "Thùng thình thùng thình, Múa lân ông địa - Nhạc thiếu nhi múa lân vui nhộn" },
    { id: '60k1N_VHcds', title: "Kids dance CHIẾC ĐÈN ÔNG SAO - Thiên Thần Dance Kids Club | Vầng Trăng Tuổi Thơ" },
    { id: 'uzvfEDuXmC4', title: "Thùng thình thùng thình, Rước đèn ông sao, Bé vui trung thu - Nhạc thiếu nhi múa lân vui nhộn" },
    { id: 'bZi2ibCsTe4', title: "Rước Đèn Trung Thu - Chiếc Đèn Ông Sao - Fami TV" },
    { id: '_8r2T85vVz0', title: "Thằng Cuội Trung Thu Cover - The Boy Cuoi Mid Autumn Festival Vietnamese Music Piano + Lyrics" },
    { id: 'Ev5Oj4KTsqI', title: "Thùng Thình Thùng Thình ♫ Nhạc Trung Thu Thiếu Nhi Sôi Động" },
    { id: 'd85JV7nElQA', title: "Rước Đèn Trung Thu, Thùng Thình Thùng Thình - Nhạc Thiếu Nhi Trung Thu Hoạt Hình Đẹp" },
    { id: '9F3twhyitPA', title: "Rước Đèn Trung Thu, Chiếc Đèn Ông Sao - Nhạc Thiếu Nhi Trung Thu Hoạt Hình Đẹp" },
  ],
  teachers_day_2027: [
    { id: 'sj_UDyfoo-A', title: "NGƯỜI GIEO MẦM XANH - HỨA KIM TUYỀN x HOÀNG DŨNG (OFFICIAL MV)" },
    { id: 'CS6mABDyOig', title: "LỜI THẦY CÔ | PHẠM HẢI ĐĂNG x TUYẾT MAI" },
    { id: 'fvmosEtyLco', title: "Những Ca Khúc Hay Nhất Về Ngày Nhà Giáo Việt Nam 20/11" },
    { id: 'D_YQPIQw8iY', title: "Bài học đầu tiên | Ca khúc cảm động dành cho thầy cô nhân ngày Nhà giáo Việt Nam 20/11 | VTV7" },
    { id: 'H_Ym70shW1Y', title: "Người Thầy - Mai Trần Lâm: Tri ân Thầy Cô - Nhà Hát Lớn Hà Nội 2023" },
    { id: '5Fdt1DeMEIY', title: "NGHỀ GIÁO TÔI YÊU - BÙI ANH TÚ | PHƯƠNG LAN | TRI ÂN NHÀ GIÁO VIỆT NAM" },
    { id: 'kRnnAnTKx44', title: "Những bài hát hay nhất về thầy cô giáo 20/11 - Bé Bào Ngư" },
    { id: 'kGQml1yJV3k', title: "Liên Khúc Em Là Cô Giáo Vùng Cao | Vân Anh - List Nhạc Tây Bắc Triệu Views Nghe Cực Hay" },
  ],
  christmas_2027: [
    { id: 'dfTCObc5BuE', title: "Top 100 Christmas Songs of All Time 🎄 3 Hour Christmas Music Playlist" },
    { id: 'QLJSDPC9Wks', title: "Ariana Grande, Mariah Carey, Justin Bieber, Christmas Songs Christmas Songs Playlist 2026" },
    { id: 'ajPqWxOIjaI', title: "Top 50 Christmas Songs of All Time 🎅🏼 Best Christmas Music Playlist" },
    { id: 'F074LkX6zr4', title: "MIN x VINCOM - HOÀ NHỊP GIÁNG SINH | OFFICIAL MUSIC VIDEO" },
    { id: 'elNHs9GyFoM', title: "TOP 10 bài hát giáng sinh tiếng anh hay nhất | Học Tiếng Anh qua bài hát" },
    { id: 'swc1J-BX8CI', title: "Nhạc Noel giáng Sinh Hay Nhất 2025 - Hai Mùa Noel - Nhạc Giáng Sinh Xưa Nhiều Ca Sĩ Hải Ngoại" },
    { id: 'CIdTgIR8Se8', title: "Last Christmas Remix - Merry Christmas 🎅 Nhạc Giáng Sinh Remix Sôi Động Hay Nhất 2026" },
    { id: '7phe-Qeq9Uk', title: "❤️ Beautiful Christmas Music Playlist 2026 ✨ Traditional Christmas Carols & Songs With Lyrics" },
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

/** Years the holiday calendar covers. The id of a holiday stays the same every year; only the dates and the year in the text change. */
export const HOLIDAY_YEARS = [2026, 2027] as const;

/** Where a holiday falls in 2026 (2027 is the base data above). Text with the year 2027 is rewritten for 2026. */
const OCCURRENCES_2026: Record<string, Partial<Pick<HolidayTheme2027, 'name' | 'shortName' | 'date' | 'dateLabel' | 'defaultGreeting'>>> = {
  new_year_2027: { date: '2026-01-01', dateLabel: '01/01/2026' },
  tet_2027: {
    name: 'Tết Nguyên Đán Bính Ngọ 2026',
    shortName: 'Tết Bính Ngọ',
    date: '2026-02-17',
    dateLabel: '17/02/2026 (Mùng 1 Tết)',
    defaultGreeting: 'Đón Xuân Bính Ngọ 2026 · Khai xuân rạng rỡ!',
  },
  womens_day_2027: { date: '2026-03-08', dateLabel: '08/03/2026' },
  reunification_2027: { date: '2026-04-30', dateLabel: '30/04 – 01/05/2026' },
  national_day_2027: { date: '2026-09-02', dateLabel: '02/09/2026' },
  mid_autumn_2027: { date: '2026-09-25', dateLabel: '25/09/2026 (15/8 Âm lịch)' },
  teachers_day_2027: { date: '2026-11-20', dateLabel: '20/11/2026' },
  christmas_2027: { date: '2026-12-25', dateLabel: '25/12/2026' },
};

/** The holiday as it falls in one year. */
export function holidayInYear(h: HolidayTheme2027, year: number): HolidayTheme2027 {
  if (year === 2027) return h;
  const over = OCCURRENCES_2026[h.id];
  if (!over || year !== 2026) return h;
  const swap = (text: string) => text.replaceAll('2027', String(year));
  return {
    ...h,
    name: over.name ?? swap(h.name),
    shortName: over.shortName ?? swap(h.shortName),
    date: over.date ?? h.date,
    dateLabel: over.dateLabel ?? swap(h.dateLabel),
    defaultGreeting: over.defaultGreeting ?? swap(h.defaultGreeting),
  };
}

function occurrences(h: HolidayTheme2027): HolidayTheme2027[] {
  return HOLIDAY_YEARS.map((y) => holidayInYear(h, y));
}

/** Resolves which holiday theme should currently render given Admin's chosen mode. */
export function resolveActiveHoliday(mode: HolidayMode, now: Date): HolidayTheme2027 | null {
  if (mode === 'default') return null;
  let best: { holiday: HolidayTheme2027; distance: number } | null = null;
  for (const h of HOLIDAYS_2027) {
    if (mode !== 'auto' && h.id !== mode) continue;
    for (const o of occurrences(h)) {
      const daysUntil = dayDiff(o.date, now);
      const [before, after] = o.windowDays;
      const inWindow = daysUntil <= before && daysUntil >= -after;
      // A chosen holiday is shown whatever the date: take the nearest year. Auto needs the date to be inside the window.
      if (mode === 'auto' && !inWindow) continue;
      const distance = Math.abs(daysUntil);
      if (!best || distance < best.distance) best = { holiday: o, distance };
    }
  }
  return best ? best.holiday : null;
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
