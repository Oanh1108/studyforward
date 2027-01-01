import type { SpacedWordItem } from "@/lib/spacedRepetition";
import { synonymPairs, type SynonymPair } from "./games";
import { shuffle } from "@/lib/shuffle";

export interface RichSynonymPair extends SynonymPair {
  sentence?: string;
}

export const BUILTIN_SYNONYM_BANK: RichSynonymPair[] = [
  { w1: "opening", w2: "vacancy", meaning: "vị trí trống, việc làm cần tuyển", sentence: "There is an opening in the marketing department." },
  { w1: "requirement", w2: "prerequisite", meaning: "điều kiện tiên quyết, yêu cầu", sentence: "A degree is a requirement for this position." },
  { w1: "meet", w2: "satisfy", meaning: "thỏa mãn, đáp ứng yêu cầu", sentence: "The product must meet all safety standards." },
  { w1: "qualified", w2: "certified", meaning: "đủ trình độ, có chứng nhận", sentence: "She is a qualified candidate for the role." },
  { w1: "candidate", w2: "applicant", meaning: "ứng viên xin việc", sentence: "Each candidate will be interviewed tomorrow." },
  { w1: "purchase", w2: "buy", meaning: "mua sắm, mua hàng", sentence: "Customers can purchase tickets online." },
  { w1: "commence", w2: "start", meaning: "bắt đầu, khởi đầu", sentence: "The ceremony will commence at 9 a.m." },
  { w1: "terminate", w2: "end", meaning: "chấm dứt, kết thúc", sentence: "They decided to terminate the contract early." },
  { w1: "annual", w2: "yearly", meaning: "hàng năm, thường niên", sentence: "Our annual report is published in March." },
  { w1: "obtain", w2: "acquire", meaning: "đạt được, thu được", sentence: "You need to obtain a permit before building." },
  { w1: "notify", w2: "inform", meaning: "thông báo cho ai đó", sentence: "Please notify us if your plans change." },
  { w1: "permit", w2: "allow", meaning: "cho phép làm gì", sentence: "The rules do not permit smoking inside." },
  { w1: "finish", w2: "complete", meaning: "hoàn thành, xong", sentence: "We must finish the project before Friday." },
  { w1: "expand", w2: "enlarge", meaning: "mở rộng quy mô", sentence: "The company plans to expand into Asia." },
  { w1: "provide", w2: "supply", meaning: "cung cấp, tiếp tế", sentence: "The hotel will provide free breakfast." },
  { w1: "assist", w2: "help", meaning: "trợ giúp, hỗ trợ", sentence: "Staff members are ready to assist visitors." },
  { w1: "modify", w2: "change", meaning: "thay đổi, chỉnh sửa", sentence: "You can modify your reservation anytime." },
  { w1: "revenue", w2: "income", meaning: "doanh thu, thu nhập", sentence: "The company saw higher revenue this quarter." },
  { w1: "client", w2: "customer", meaning: "khách hàng", sentence: "We always prioritize our client satisfaction." },
  { w1: "objective", w2: "goal", meaning: "mục tiêu phấn đấu", sentence: "Our main objective is to improve quality." },
  { w1: "evaluate", w2: "assess", meaning: "đánh giá, thẩm định", sentence: "Managers will evaluate team performance." },
  { w1: "propose", w2: "suggest", meaning: "đề xuất, gợi ý", sentence: "I would like to propose a new schedule." },
  { w1: "reduce", w2: "decrease", meaning: "giảm thiểu, hạ bớt", sentence: "We need to reduce operating costs." },
  { w1: "contract", w2: "agreement", meaning: "hợp đồng, thỏa thuận", sentence: "Both sides signed the contract yesterday." },
  { w1: "policy", w2: "regulation", meaning: "chính sách, quy định", sentence: "Please read the company privacy policy." },
  { w1: "deadline", w2: "due date", meaning: "hạn chót hoàn thành", sentence: "The deadline for applications is Monday." },
  { w1: "colleague", w2: "coworker", meaning: "đồng nghiệp công ty", sentence: "She asked a colleague to review the draft." },
  { w1: "guideline", w2: "instruction", meaning: "hướng dẫn, chỉ dẫn", sentence: "Follow every guideline in the handbook." },
  { w1: "confirm", w2: "verify", meaning: "xác nhận, kiểm chứng", sentence: "Please confirm your attendance by email." },
  { w1: "cancel", w2: "call off", meaning: "hủy bỏ lịch trình", sentence: "They had to cancel the outdoor event." },
  { w1: "renovate", w2: "repair", meaning: "sửa chữa, tân trang", sentence: "The museum will renovate its main hall." },
  { w1: "reimburse", w2: "refund", meaning: "hoàn tiền, bồi hoàn", sentence: "The company will reimburse travel expenses." },
  { w1: "mandatory", w2: "compulsory", meaning: "bắt buộc, cưỡng chế", sentence: "Safety training is mandatory for all staff." },
  { w1: "exhibit", w2: "display", meaning: "trưng bày, triển lãm", sentence: "Artists will exhibit their paintings here." },
  { w1: "oversee", w2: "supervise", meaning: "giám sát, quản lý", sentence: "He was hired to oversee daily operations." },
  { w1: "emphasize", w2: "highlight", meaning: "nhấn mạnh, làm nổi bật", sentence: "The speaker wanted to emphasize teamwork." },
  { w1: "achieve", w2: "accomplish", meaning: "đạt được thành tựu", sentence: "Together we can achieve great results." },
  { w1: "rapid", w2: "fast", meaning: "nhanh chóng, tốc độ", sentence: "The city experienced rapid growth." },
  { w1: "sufficient", w2: "enough", meaning: "đầy đủ, thỏa đáng", sentence: "Make sure you have sufficient time." },
  { w1: "opportunity", w2: "chance", meaning: "cơ hội, thời cơ", sentence: "This internship is a great opportunity." },
];

/**
 * Builds a guaranteed synonym pair list: prioritizes the learner's own synonym pairs
 * and tops up with BUILTIN_SYNONYM_BANK so every synonym game is always playable.
 */
export function buildPlayableSynonymPairs(
  wordPool: SpacedWordItem[],
  minCount = 12,
): RichSynonymPair[] {
  const own = synonymPairs(wordPool);
  const exampleById = new Map(wordPool.map((w) => [w.id, w.example]));
  const result: RichSynonymPair[] = own.map((p) => ({
    ...p,
    sentence: p.itemId ? exampleById.get(p.itemId) || undefined : undefined,
  }));
  const used = new Set(result.flatMap((p) => [p.w1.toLowerCase(), p.w2.toLowerCase()]));

  if (result.length < minCount) {
    for (const b of shuffle(BUILTIN_SYNONYM_BANK)) {
      if (used.has(b.w1.toLowerCase()) || used.has(b.w2.toLowerCase())) continue;
      used.add(b.w1.toLowerCase()).add(b.w2.toLowerCase());
      result.push(b);
      if (result.length >= Math.max(minCount, 20)) break;
    }
  }
  return shuffle(result);
}
