/** Lunar New Year's Day. Add later years here; without one the site simply stays undecorated. */
const NEW_YEARS = [
  { date: [2027, 2, 6], name: 'Đinh Mùi' },
  { date: [2028, 1, 26], name: 'Mậu Thân' },
  { date: [2029, 2, 13], name: 'Kỷ Dậu' },
  { date: [2030, 2, 3], name: 'Canh Tuất' },
] as const;

const DAYS_BEFORE = 70;
/** Until the first full moon of the year, when the holiday season is over. */
const DAYS_AFTER = 14;

export interface TetSeason {
  name: string;
  /** 0 on New Year's Day, negative in the days after it. */
  daysLeft: number;
}

/** The coming (or just arrived) Tet when `now` is close enough to decorate for it, otherwise null. */
export function tetSeason(now: Date): TetSeason | null {
  // counted in calendar days, so the hour and the clock changing do not matter
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  for (const { date: [year, month, day], name } of NEW_YEARS) {
    const daysLeft = Math.round((Date.UTC(year, month - 1, day) - today) / 86400000);
    if (daysLeft <= DAYS_BEFORE && daysLeft >= -DAYS_AFTER) return { name, daysLeft };
  }
  return null;
}

export function tetCountdown({ name, daysLeft }: TetSeason): string {
  if (daysLeft > 0) return `Còn ${daysLeft} ngày đến Tết ${name}`;
  return daysLeft === 0 ? `Chúc mừng năm mới ${name}!` : `Xuân ${name} an khang`;
}

export const TET_WORDS = [
  { word: 'lucky money', ipa: '/ˈlʌk.i ˈmʌn.i/', meaning: 'tiền lì xì' },
  { word: 'peach blossom', ipa: '/piːtʃ ˈblɒs.əm/', meaning: 'hoa đào' },
  { word: 'apricot blossom', ipa: '/ˈeɪ.prɪ.kɒt ˈblɒs.əm/', meaning: 'hoa mai' },
  { word: "New Year's Eve", ipa: '/ˌnjuː jɪəz ˈiːv/', meaning: 'đêm giao thừa' },
  { word: 'fireworks', ipa: '/ˈfaɪə.wɜːks/', meaning: 'pháo hoa' },
  { word: 'family reunion', ipa: '/ˈfæm.əl.i riːˈjuː.njən/', meaning: 'sum họp gia đình' },
  { word: 'sticky rice cake', ipa: '/ˈstɪk.i raɪs keɪk/', meaning: 'bánh chưng, bánh tét' },
  { word: 'kumquat tree', ipa: '/ˈkʌm.kwɒt triː/', meaning: 'cây quất' },
  { word: 'lantern', ipa: '/ˈlæn.tən/', meaning: 'đèn lồng' },
  { word: 'ancestor', ipa: '/ˈæn.ses.tər/', meaning: 'tổ tiên' },
  { word: 'first visitor', ipa: '/fɜːst ˈvɪz.ɪ.tər/', meaning: 'người xông đất' },
  { word: 'prosperity', ipa: '/prɒsˈper.ə.ti/', meaning: 'sự thịnh vượng' },
] as const;
