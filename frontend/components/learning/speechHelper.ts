import { SupportedLanguage, SUPPORTED_LANGUAGES } from '@/lib/languages';

export interface SpeakResult {
  success: boolean;
  hasNativeVoice: boolean;
  message?: string;
}

const BAD_VOICE = /espeak|compact|albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|grandma|grandpa|rocko|shelley|flo\b|eddy|reed|sandy/i;
const GOOD_VOICE = /natural|neural|online|premium|enhanced|siri/i;
const PREFERRED_NAMES = /google|samantha|ava\b|allison|serena|daniel|karen|moira|tessa|zira|aria|jenny|guy|libby|sonia/i;

function scoreVoice(v: SpeechSynthesisVoice, locale: string): number {
  let score = 0;
  const lang = v.lang.replace('_', '-').toLowerCase();
  if (lang === locale.toLowerCase()) score += 40;
  if (GOOD_VOICE.test(v.name)) score += 60; // giọng neural/natural nghe giống người thật nhất
  if (/google/i.test(v.name)) score += 25;
  if (PREFERRED_NAMES.test(v.name)) score += 15;
  if (v.localService) score += 5;
  if (BAD_VOICE.test(v.name)) score -= 100;
  return score;
}

/**
 * Tìm voice nghe tự nhiên nhất cho ngôn ngữ yêu cầu từ danh sách voices của trình duyệt
 * (ưu tiên giọng Natural/Neural/Google, tránh giọng robot như eSpeak hay giọng "lạ" của macOS).
 */
export function findBestVoice(localeOrLang: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }

  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const prefix = localeOrLang.split('-')[0].toLowerCase();
  const candidates = voices.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(prefix));
  if (candidates.length === 0) return null;

  let best = candidates[0];
  let bestScore = -Infinity;
  for (const v of candidates) {
    const score = scoreVoice(v, localeOrLang);
    if (score > bestScore) {
      best = v;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Kiểm tra xem trình duyệt / thiết bị hiện tại có hỗ trợ giọng đọc bản ngữ hay không
 */
export function isAudioSupported(languageOrLocale: SupportedLanguage | string = 'en'): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  let targetLocale = languageOrLocale;
  if (languageOrLocale in SUPPORTED_LANGUAGES) {
    targetLocale = SUPPORTED_LANGUAGES[languageOrLocale as SupportedLanguage].ttsLocale;
  }
  return Boolean(findBestVoice(targetLocale));
}

/**
 * Phát âm từ/cụm từ theo đúng ngôn ngữ học (en, th, ko, zh, ja hoặc locale cụ thể)
 * Nếu thiết bị không có giọng đọc tương ứng, trả về thông báo để giao diện báo cho người dùng
 */
export function speakText(
  text: string,
  languageOrLocale: SupportedLanguage | string = 'en',
  rate: number = 0.95
): Promise<SpeakResult> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve({
        success: false,
        hasNativeVoice: false,
        message: 'Trình duyệt của bạn không hỗ trợ tính năng phát âm (Speech Synthesis).',
      });
      return;
    }

    try {
      window.speechSynthesis.cancel(); // Dừng phát âm hiện tại

      let targetLocale = languageOrLocale;
      let langName = 'ngôn ngữ này';

      if (languageOrLocale in SUPPORTED_LANGUAGES) {
        const langConfig = SUPPORTED_LANGUAGES[languageOrLocale as SupportedLanguage];
        targetLocale = langConfig.ttsLocale;
        langName = langConfig.name;
      }

      const voice = findBestVoice(targetLocale);
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = targetLocale;
      utterance.rate = rate;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      let hasNativeVoice = true;
      let warningMessage: string | undefined = undefined;

      if (voice) {
        utterance.voice = voice;
      } else {
        // Không tìm thấy giọng bản địa cài trên thiết bị
        hasNativeVoice = false;
        warningMessage = `Thiết bị chưa cài gói giọng đọc cho ${langName}. Bạn vẫn có thể tiếp tục học bình thường.`;
      }

      utterance.onend = () => {
        resolve({ success: true, hasNativeVoice, message: warningMessage });
      };

      utterance.onerror = (e) => {
        resolve({
          success: false,
          hasNativeVoice,
          message: e.error === 'not-allowed' ? 'not-allowed' : (warningMessage || 'Không thể phát âm từ này do thiết bị chưa hỗ trợ.'),
        });
      };

      window.speechSynthesis.speak(utterance);
    } catch {
      resolve({
        success: false,
        hasNativeVoice: false,
        message: 'Lỗi phát âm.',
      });
    }
  });
}
