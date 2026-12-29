"use client";

import { useEffect, useState, useCallback } from "react";
import { ArrowLeft, Check, CheckCircle2, RotateCcw, Star, Trophy, Volume2, VolumeX, X } from "lucide-react";
import { SpacedWordItem, analyzeWordStructure } from "@/lib/spacedRepetition";
import { useT } from "@/lib/i18n/useT";
import { playEffectSound } from "./shared";
import { TOEIC_SYNONYM_PAIRS } from "./SynonymBlockBlastGame";
import { ownId, wordAndSynonyms } from "@/lib/vocabulary/games";
import { chooseDistractors, meaningParts, speakOnPick, type OptionLang } from "@/lib/vocabulary/multiChoice";
import { shuffle } from "@/lib/shuffle";

function playClipboardSound(kind: "tick" | "right" | "wrong") {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    if (kind === "tick") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.03);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
    } else if (kind === "right") {
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        const t0 = now + i * 0.05;
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.09, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.17);
      });
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.linearRampToValueAtTime(100, now + 0.14);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    }
    window.setTimeout(() => ctx.close().catch(() => {}), 360);
  } catch {
    /* ignore audio errors */
  }
}

// ==========================================
// GAME: MULTI-SELECT QUIZ (TRẮC NGHIỆM ĐA ĐÁP ÁN)
// ==========================================

export const COMMON_EXTRA_SYNONYMS: Record<string, { synonyms: string[]; viMeanings: string[] }> = {
  "mobile phone": {
    synonyms: ["cellphone", "cellular phone", "smartphone"],
    viMeanings: ["điện thoại di động", "thiết bị di động cầm tay", "điện thoại cầm tay"],
  },
  cellphone: {
    synonyms: ["mobile phone", "cellular phone", "smartphone"],
    viMeanings: ["điện thoại di động", "điện thoại cầm tay"],
  },
  smartphone: {
    synonyms: ["mobile phone", "cellphone"],
    viMeanings: ["điện thoại thông minh", "điện thoại di động"],
  },
  opening: {
    synonyms: ["vacancy", "job opportunity"],
    viMeanings: ["vị trí tuyển dụng", "vị trí còn trống", "cơ hội việc làm"],
  },
  requirement: {
    synonyms: ["prerequisite", "condition"],
    viMeanings: ["điều kiện tiên quyết", "yêu cầu bắt buộc"],
  },
  meet: {
    synonyms: ["satisfy", "fulfill"],
    viMeanings: ["thỏa mãn yêu cầu", "đáp ứng tiêu chuẩn"],
  },
  purchase: {
    synonyms: ["buy", "acquire"],
    viMeanings: ["mua sắm", "mua hàng", "tậu về"],
  },
  commence: {
    synonyms: ["start", "begin", "launch"],
    viMeanings: ["bắt đầu", "khởi đầu", "khai mạc"],
  },
  terminate: {
    synonyms: ["end", "conclude", "cease"],
    viMeanings: ["chấm dứt", "kết thúc", "dừng lại"],
  },
  annual: {
    synonyms: ["yearly", "every year"],
    viMeanings: ["hàng năm", "thường niên", "mỗi năm một lần"],
  },
  obtain: {
    synonyms: ["acquire", "get", "gain"],
    viMeanings: ["đạt được", "thu được", "giành được"],
  },
  notify: {
    synonyms: ["inform", "advise"],
    viMeanings: ["thông báo", "báo tin", "cho biết"],
  },
  permit: {
    synonyms: ["allow", "authorize"],
    viMeanings: ["cho phép", "cấp phép", "chấp thuận"],
  },
  finish: {
    synonyms: ["complete", "finalize"],
    viMeanings: ["hoàn thành", "xong xuôi", "kết thúc"],
  },
  expand: {
    synonyms: ["enlarge", "extend", "broaden"],
    viMeanings: ["mở rộng", "phát triển thêm", "nới rộng"],
  },
  provide: {
    synonyms: ["supply", "give", "furnish"],
    viMeanings: ["cung cấp", "tiếp tế", "trang bị"],
  },
  assist: {
    synonyms: ["help", "support", "aid"],
    viMeanings: ["trợ giúp", "hỗ trợ", "giúp đỡ"],
  },
  modify: {
    synonyms: ["change", "alter", "adjust"],
    viMeanings: ["thay đổi", "chỉnh sửa", "điều chỉnh"],
  },
  revenue: {
    synonyms: ["income", "earnings", "turnover"],
    viMeanings: ["doanh thu", "thu nhập", "tiền lời thu về"],
  },
  client: {
    synonyms: ["customer", "patron", "buyer"],
    viMeanings: ["khách hàng", "đối tác mua hàng"],
  },
  objective: {
    synonyms: ["goal", "target", "aim"],
    viMeanings: ["mục tiêu", "đích đến", "chỉ tiêu phấn đấu"],
  },
  evaluate: {
    synonyms: ["assess", "appraise", "estimate"],
    viMeanings: ["đánh giá", "thẩm định", "xét định"],
  },
  propose: {
    synonyms: ["suggest", "recommend"],
    viMeanings: ["đề xuất", "gợi ý", "kiến nghị"],
  },
  reduce: {
    synonyms: ["decrease", "cut down", "diminish"],
    viMeanings: ["giảm bớt", "hạ thấp", "cắt giảm"],
  },
  contract: {
    synonyms: ["agreement", "deal", "compact"],
    viMeanings: ["hợp đồng", "thỏa thuận", "giao kèo"],
  },
  policy: {
    synonyms: ["regulation", "rule", "guideline"],
    viMeanings: ["chính sách", "quy định", "điều lệ"],
  },
  deadline: {
    synonyms: ["due date", "time limit"],
    viMeanings: ["hạn chót", "thời hạn hoàn thành", "ngày đến hạn"],
  },
  colleague: {
    synonyms: ["coworker", "peer", "workmate"],
    viMeanings: ["đồng nghiệp", "bạn cùng cơ quan", "người làm cùng"],
  },
  guideline: {
    synonyms: ["instruction", "direction", "protocol"],
    viMeanings: ["hướng dẫn", "chỉ dẫn", "nguyên tắc định hướng"],
  },
  confirm: {
    synonyms: ["verify", "validate", "check"],
    viMeanings: ["xác nhận", "kiểm chứng", "chứng thực"],
  },
  cancel: {
    synonyms: ["call off", "abort", "revoke"],
    viMeanings: ["hủy bỏ", "bãi bỏ", "hủy lịch"],
  },
  renovate: {
    synonyms: ["repair", "remodel", "refurbish"],
    viMeanings: ["sửa chữa", "tân trang", "nâng cấp"],
  },
  reimburse: {
    synonyms: ["refund", "repay", "compensate"],
    viMeanings: ["hoàn tiền", "bồi hoàn", "thanh toán lại"],
  },
  mandatory: {
    synonyms: ["compulsory", "obligatory", "required"],
    viMeanings: ["bắt buộc", "cưỡng chế", "bắt buộc phải theo"],
  },
  exhibit: {
    synonyms: ["display", "show", "showcase"],
    viMeanings: ["trưng bày", "triển lãm", "trình chiếu"],
  },
  oversee: {
    synonyms: ["supervise", "manage", "monitor"],
    viMeanings: ["giám sát", "quản lý", "trông coi"],
  },
  emphasize: {
    synonyms: ["highlight", "stress", "underline"],
    viMeanings: ["nhấn mạnh", "làm nổi bật", "chú trọng"],
  },
  achieve: {
    synonyms: ["accomplish", "attain", "reach"],
    viMeanings: ["đạt được", "hoàn thành mục tiêu", "gặt hái"],
  },
  rapid: {
    synonyms: ["fast", "quick", "speedy"],
    viMeanings: ["nhanh chóng", "thần tốc", "chóng vánh"],
  },
  sufficient: {
    synonyms: ["enough", "adequate", "satisfactory"],
    viMeanings: ["đầy đủ", "thỏa đáng", "vừa đủ"],
  },
  opportunity: {
    synonyms: ["chance", "occasion", "opening"],
    viMeanings: ["cơ hội", "thời cơ", "dịp thuận lợi"],
  },
};

export interface MultiSelectOption {
  id: string;
  text: string;
  englishWord: string;
  phonetic?: string;
  isCorrect: boolean;
  type: "meaning" | "synonym" | "distractor";
  /** What the option is written in; its label follows this, so a label never tells right from wrong. */
  lang: OptionLang;
  badgeLabel?: string;
}

export interface MultiSelectQuestion {
  targetWord: SpacedWordItem;
  options: MultiSelectOption[];
  correctAnswersCount: number;
}

export function MultiSelectQuizGame({
  wordPool,
  soundEnabled,
  onToggleSound,
  onSpeech,
  onBackToSetup,
  onWordAnswered,
  onGameComplete,
}: {
  wordPool: SpacedWordItem[];
  soundEnabled: boolean;
  onToggleSound?: () => void;
  onSpeech: (word: string) => void;
  gameInfo?: { gameName: string; folderName: string; totalWords: number };
  onBackToSetup?: () => void;
  /** `partial`: some right answers found and none wrong. It still counts as known, but only as Hard. */
  onWordAnswered?: (wordItem: SpacedWordItem, isCorrect: boolean, partial?: boolean) => void;
  onGameComplete?: () => void;
}) {
  const t = useT();
  const [questions, setQuestions] = useState<MultiSelectQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<"perfect" | "partial" | "wrong" | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [perfectCount, setPerfectCount] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);

  // 1. Build questions list from wordPool
  const initQuestions = useCallback(() => {
    if (!wordPool || wordPool.length === 0) return;

    // Use full wordPool selected by user (e.g. 5, 10, 20, 30, 50, or all 65+)
    const chosenTargets = shuffle(wordPool);

    const generated: MultiSelectQuestion[] = chosenTargets.map((target) => {
      const analysis = analyzeWordStructure(target.word);
      const headLower = analysis.headword.toLowerCase().trim();

      // Collect correct options
      const correctPool: { text: string; englishWord: string; phonetic?: string; type: "meaning" | "synonym"; badgeLabel?: string }[] = [];

      // A. Meaning chunks from target.meaning
      if (target.meaning) {
        meaningParts(target.meaning).forEach((p) => {
          if (!correctPool.some((c) => c.text.toLowerCase() === p.toLowerCase())) {
            correctPool.push({
              text: p,
              englishWord: target.word,
              phonetic: analysis.phonetic,
              type: "meaning",
              badgeLabel: "Nghĩa tiếng Việt",
            });
          }
        });
      }

      // B. Synonyms from analyzeWordStructure
      if (analysis.synonym) {
        const synParts = analysis.synonym
          .split(/[,;/=]/)
          .map((s) => s.trim())
          .filter((s) => s.length >= 2);
        synParts.forEach((sp) => {
          if (!correctPool.some((c) => c.text.toLowerCase() === sp.toLowerCase())) {
            correctPool.push({
              text: sp,
              englishWord: sp,
              type: "synonym",
              badgeLabel: "Từ đồng nghĩa",
            });
          }
        });
      }

      // The synonyms saved with the word
      wordAndSynonyms(target).synonyms.forEach((syn) => {
        if (!correctPool.some((c) => c.text.toLowerCase() === syn)) {
          correctPool.push({ text: syn, englishWord: syn, type: "synonym", badgeLabel: "Từ đồng nghĩa" });
        }
      });

      // C. Built-in extra synonyms / collocations dictionary, for the practice words only
      const practice = ownId(target.id) === null;
      const dictEntry = practice ? COMMON_EXTRA_SYNONYMS[headLower] : undefined;
      if (dictEntry) {
        dictEntry.viMeanings.forEach((vm) => {
          if (!correctPool.some((c) => c.text.toLowerCase() === vm.toLowerCase())) {
            correctPool.push({
              text: vm,
              englishWord: target.word,
              phonetic: analysis.phonetic,
              type: "meaning",
              badgeLabel: "Nghĩa tiếng Việt",
            });
          }
        });
        dictEntry.synonyms.forEach((syn) => {
          if (!correctPool.some((c) => c.text.toLowerCase() === syn.toLowerCase())) {
            correctPool.push({
              text: syn,
              englishWord: syn,
              type: "synonym",
              badgeLabel: "Từ đồng nghĩa (EN)",
            });
          }
        });
      }

      // D. TOEIC synonym pairs
      (practice ? TOEIC_SYNONYM_PAIRS : []).forEach((pair) => {
        if (pair.w1.toLowerCase() === headLower) {
          if (!correctPool.some((c) => c.text.toLowerCase() === pair.w2.toLowerCase())) {
            correctPool.push({
              text: pair.w2,
              englishWord: pair.w2,
              type: "synonym",
              badgeLabel: "Từ đồng nghĩa TOEIC",
            });
          }
        } else if (pair.w2.toLowerCase() === headLower) {
          if (!correctPool.some((c) => c.text.toLowerCase() === pair.w1.toLowerCase())) {
            correctPool.push({
              text: pair.w1,
              englishWord: pair.w1,
              type: "synonym",
              badgeLabel: "Từ đồng nghĩa TOEIC",
            });
          }
        }
      });

      // Ensure at least 1 correct option
      if (correctPool.length === 0) {
        correctPool.push({
          text: target.meaning || target.word,
          englishWord: target.word,
          phonetic: analysis.phonetic,
          type: "meaning",
          badgeLabel: "Nghĩa chuẩn",
        });
      }

      // Filter and clean duplicate entries
      const uniqueCorrect: { text: string; englishWord: string; phonetic?: string; type: "meaning" | "synonym"; badgeLabel?: string }[] = [];
      correctPool.forEach((item) => {
        const cleanText = item.text.trim();
        if (!cleanText) return;
        if (!uniqueCorrect.some((c) => c.text.toLowerCase() === cleanText.toLowerCase())) {
          uniqueCorrect.push({ ...item, text: cleanText });
        }
      });

      // Genuine correct answers: If the word has 1 meaning/synonym, only 1 answer is correct!
      // If it has multiple real meanings or synonyms, pick up to 3.
      const shuffledCorrect = shuffle(uniqueCorrect);
      const chosenCorrect = shuffledCorrect.slice(0, Math.min(3, uniqueCorrect.length));

      // Wrong options come from the other words of the pool: each of their meanings, and their headwords
      const candidates: { text: string; lang: OptionLang; englishWord: string; phonetic?: string }[] = [];
      wordPool.forEach((other) => {
        if (other.id === target.id) return;
        const otherAnalysis = analyzeWordStructure(other.word);
        const otherHead = otherAnalysis.headword.toLowerCase().trim();
        if (otherHead === headLower) return;
        meaningParts(other.meaning || "").forEach((part) =>
          candidates.push({ text: part, lang: "vi", englishWord: other.word, phonetic: otherAnalysis.phonetic }),
        );
        if (otherHead) candidates.push({ text: otherHead, lang: "en", englishWord: other.word, phonetic: otherAnalysis.phonetic });
      });

      // 3 wrong options for a single answer (4 in all); 2-3 when there are several right ones
      const neededDistractors = chosenCorrect.length === 1 ? 3 : Math.min(3, Math.max(2, 5 - chosenCorrect.length));
      const rightLangs = new Set<OptionLang>(chosenCorrect.map((c) => (c.type === "meaning" ? "vi" : "en")));
      const taken = new Set(uniqueCorrect.map((c) => c.text.toLowerCase()));
      const chosenDistractors = chooseDistractors(candidates, rightLangs, taken, neededDistractors);

      // Combine options
      const finalOptions: MultiSelectOption[] = [
        ...chosenCorrect.map((c, i) => ({
          id: `opt-correct-${i}-${Date.now()}-${Math.random()}`,
          text: c.text,
          englishWord: c.englishWord || (c.type === "synonym" ? c.text : target.word),
          phonetic: c.phonetic,
          isCorrect: true,
          type: c.type,
          lang: (c.type === "meaning" ? "vi" : "en") as OptionLang,
          badgeLabel: c.badgeLabel,
        })),
        ...chosenDistractors.map((d, i) => ({
          id: `opt-wrong-${i}-${Date.now()}-${Math.random()}`,
          text: d.text,
          englishWord: d.englishWord,
          phonetic: d.phonetic,
          isCorrect: false,
          type: "distractor" as const,
          lang: d.lang,
          badgeLabel: "Đáp án nhiễu",
        })),
      ];

      return {
        targetWord: target,
        options: shuffle(finalOptions),
        correctAnswersCount: chosenCorrect.length,
      };
    })
      // a question with nothing wrong to pick would be answered by selecting everything
      .filter((q) => q.options.some((o) => !o.isCorrect));

    setQuestions(generated);
    setCurrentIndex(0);
    setSelectedIds([]);
    setIsSubmitted(false);
    setSubmissionResult(null);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setPerfectCount(0);
    setIsGameOver(false);
  }, [wordPool]);

  useEffect(() => {
    initQuestions();
  }, [initQuestions]);

  const currentQ = questions[currentIndex];
  const [resultOpen, setResultOpen] = useState(false);

  // Auto pronounce target word when switching question
  useEffect(() => {
    if (currentQ?.targetWord) {
      onSpeech(currentQ.targetWord.word);
    }
  }, [currentIndex, currentQ?.targetWord, onSpeech]);

  // Handle option toggle & pronounce English word when selected
  const toggleOption = (id: string) => {
    if (isSubmitted || isGameOver) return;
    if (soundEnabled) playClipboardSound("tick");

    const targetOpt = currentQ?.options.find((o) => o.id === id);

    if (currentQ?.correctAnswersCount === 1) {
      const willBeSelected = !selectedIds.includes(id);
      setSelectedIds(willBeSelected ? [id] : []);
      const spoken = willBeSelected && targetOpt ? speakOnPick(targetOpt) : null;
      if (spoken) onSpeech(spoken);
    } else {
      const willBeSelected = !selectedIds.includes(id);
      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
      const spoken = willBeSelected && targetOpt ? speakOnPick(targetOpt) : null;
      if (spoken) onSpeech(spoken);
    }
  };

  // Submit Answer
  const handleSubmitAnswer = () => {
    if (isSubmitted || !currentQ || selectedIds.length === 0) return;

    setIsSubmitted(true);

    const correctOptions = currentQ.options.filter((o) => o.isCorrect);
    const correctIds = new Set(correctOptions.map((o) => o.id));

    const selectedCorrectCount = selectedIds.filter((id) => correctIds.has(id)).length;
    const selectedWrongCount = selectedIds.filter((id) => !correctIds.has(id)).length;

    const isAllCorrect =
      selectedCorrectCount === correctOptions.length && selectedWrongCount === 0;
    const isPartial = selectedCorrectCount > 0 && selectedWrongCount === 0;

    if (isAllCorrect) {
      if (soundEnabled) playClipboardSound("right");
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      if (nextStreak > maxStreak) setMaxStreak(nextStreak);
      const comboMult = nextStreak >= 3 ? 2 : 1;
      const points = 100 * comboMult;
      setScore((s) => s + points);
      setPerfectCount((p) => p + 1);
      setSubmissionResult("perfect");
    } else if (isPartial) {
      if (soundEnabled) playClipboardSound("right");
      setStreak(0); // only a perfect answer keeps the combo
      setScore((s) => s + 50);
      setSubmissionResult("partial");
    } else {
      if (soundEnabled) playClipboardSound("wrong");
      setStreak(0);
      setSubmissionResult("wrong");
    }

    if (currentQ?.targetWord) {
      const partialOnly = isPartial && !isAllCorrect;
      onWordAnswered?.(currentQ.targetWord, isAllCorrect || partialOnly, partialOnly);
    }
  };

  // Next Question
  const handleNextQuestion = () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((i) => i + 1);
      setSelectedIds([]);
      setIsSubmitted(false);
      setSubmissionResult(null);
    } else {
      setIsGameOver(true);
      playEffectSound("victory", soundEnabled);
      onGameComplete?.();
    }
  };

  // Keyboard shortcut support: 1..4 toggle, Enter submit/next, Tab speak
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isGameOver) return;
      if (e.key === "Tab" && currentQ) {
        e.preventDefault();
        onSpeech(currentQ.targetWord.word);
        return;
      }
      if (!isSubmitted) {
        const num = parseInt(e.key, 10);
        if (num >= 1 && num <= (currentQ?.options.length || 0)) {
          e.preventDefault();
          toggleOption(currentQ!.options[num - 1].id);
        } else if (e.key === "Enter" && selectedIds.length > 0) {
          e.preventDefault();
          handleSubmitAnswer();
        }
      } else {
        if ((e.target as HTMLElement | null)?.closest?.("button, a")) return;
        if (e.key === "Enter") {
          e.preventDefault();
          handleNextQuestion();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  if (!currentQ && !isGameOver) {
    return (
      <div className="flex h-dvh w-screen items-center justify-center bg-[#EFE7DC] text-sm font-bold text-[#6E5659]">
        {t("Đang chuẩn bị phiếu bài tập...")}
      </div>
    );
  }

  const analysis = currentQ ? analyzeWordStructure(currentQ.targetWord.word) : null;
  const rawIpa = currentQ?.targetWord.phonetic?.trim() || analysis?.phonetic?.trim() || "";
  const cleanHeadLower = analysis?.headword.toLowerCase().trim() || "";
  const shownIpa =
    rawIpa && rawIpa.replace(/[ˈˌ/]/g, "").toLowerCase() !== cleanHeadLower ? rawIpa : "";
  const progressPct = questions.length
    ? ((currentIndex + (isSubmitted ? 1 : 0)) / questions.length) * 100
    : 0;

  return (
    <div
      className="relative flex h-dvh w-screen flex-col overflow-hidden"
      style={{
        background:
          "radial-gradient(50% 45% at 12% 10%, rgba(255, 248, 235, 0.55), transparent 65%), linear-gradient(155deg, #EFE7DC 0%, #E4D6C6 52%, #D6C4B0 100%)",
      }}
    >
      {/* 1. Single Compact HUD */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              aria-label={t("Quay lại")}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#24191C] transition-colors hover:bg-black/5"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <h1 className="text-sm font-extrabold text-[#24191C] sm:text-base">
            {t("Chọn nhiều đáp án")}
          </h1>
        </div>

        {/* Center Progress + Score Pill */}
        <div className="flex items-center gap-3 rounded-full border border-[#D6C6B6] bg-white/80 px-4 py-1.5 text-xs font-extrabold text-[#24191C] shadow-xs backdrop-blur-sm sm:gap-4">
          <span className="tabular-nums">
            {t("Câu")} {currentIndex + 1}/{questions.length}
          </span>
          <div className="hidden h-2 w-24 overflow-hidden rounded-full bg-[#E8DDD1] sm:block">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, progressPct)}%`,
                background: "linear-gradient(90deg, #9F1239, #D97706)",
              }}
            />
          </div>
          <span className="inline-flex items-center gap-1 tabular-nums text-[#8C2332]">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" /> {score}
          </span>
        </div>

        {/* Right Sound Toggle */}
        {onToggleSound ? (
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={t("Bật/tắt âm thanh")}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#D6C6B6] bg-white/80 text-[#24191C] hover:bg-white"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        ) : (
          <span className="w-9" />
        )}
      </header>

      {/* 2. Mahogany Clipboard + Brass Clip + Cream Paper Worksheet */}
      {currentQ && analysis && (
        <main className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 items-center justify-center px-4 pb-5 pt-2 sm:px-6">
          <div
            className="relative w-full rounded-[28px] p-3.5 pt-7 sm:p-5 sm:pt-8"
            style={{
              background: "linear-gradient(168deg, #5D3228 0%, #45221C 52%, #2F1612 100%)",
              boxShadow: "0 10px 0 #210F0C, 0 24px 48px rgba(33, 15, 12, 0.45)",
            }}
          >
            {/* Brushed Brass Clip at Top Center */}
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-0 z-20 flex h-8 w-36 -translate-x-1/2 -translate-y-2 items-center justify-between rounded-b-xl rounded-t-md border border-[#855A19]/60 px-3 shadow-md"
              style={{ background: "linear-gradient(180deg, #F3D28F 0%, #A67628 100%)" }}
            >
              <span className="h-2 w-2 rounded-full bg-[#5C3D0E] shadow-inner" />
              <span className="font-mono text-[10px] font-black tracking-widest text-[#3D2605]">
                SF · 2027
              </span>
              <span className="h-2 w-2 rounded-full bg-[#5C3D0E] shadow-inner" />
            </div>

            {/* Paper Stack Wrapper */}
            <div className="relative">
              {/* 2 Tilted Cream Backing Sheets */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -rotate-[0.6deg] rounded-2xl border border-[#D9C9B8] bg-[#F2E8DC]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rotate-[0.9deg] rounded-2xl border border-[#D9C9B8] bg-[#F2E8DC]"
              />

              {/* 3. Main 2-Column Cream Paper Worksheet */}
              <div
                className="relative z-10 grid grid-cols-1 gap-5 rounded-2xl border border-[#D9C9B8] p-5 shadow-md sm:grid-cols-12 sm:gap-7 sm:p-7"
                style={{
                  background:
                    "repeating-linear-gradient(transparent, transparent 31px, rgba(159, 18, 57, 0.045) 32px), linear-gradient(180deg, #FFFDF9 0%, #FAF3EA 100%)",
                }}
              >
                {/* Left Column */}
                <div className="flex flex-col justify-between gap-4 sm:col-span-5 sm:border-r sm:border-dashed sm:border-[#D9C9B8] sm:pr-6">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-[#9F1239]/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#9F1239]">
                        MÃ ĐỀ · SF-27
                      </span>
                      {analysis.posTags.length > 0 && (
                        <span className="text-xs italic text-[#6E5D57]">
                          {analysis.posTags.join(", ")}
                        </span>
                      )}
                    </div>

                    <h2 className="font-serif text-4xl font-extrabold tracking-tight text-[#24191C] sm:text-5xl">
                      {analysis.headword}
                    </h2>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {shownIpa && (
                        <span className="font-mono text-sm font-semibold text-[#6E5D57]">
                          {shownIpa}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onSpeech(currentQ.targetWord.word)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E0CDB8] bg-white px-3 py-1 text-xs font-bold text-[#9F1239] transition-colors hover:border-[#9F1239]"
                      >
                        <Volume2 className="h-3.5 w-3.5" /> {t("Nghe")} (Tab)
                      </button>
                    </div>

                    <div className="inline-block rounded-xl border border-[#E0CDB8] bg-[#F3E6D8] px-3 py-1.5 text-xs font-bold text-[#7A1B2E]">
                      {currentQ.correctAnswersCount === 1
                        ? t("Chọn 1 đáp án đúng nhất")
                        : t("Chọn {n} đáp án", {
                            n: currentQ.correctAnswersCount,
                          })}
                    </div>
                  </div>

                  {isSubmitted && currentQ.targetWord.example && (
                    <div className="rounded-xl border border-[#E0CDB8] bg-white/80 p-3 text-xs text-[#24191C]">
                      <span className="font-extrabold text-[#9F1239]">{t("Ví dụ thực tế:")} </span>
                      <span className="italic text-[#5C4448]">{currentQ.targetWord.example}</span>
                    </div>
                  )}
                </div>

                {/* Right Column: 4 Square-Checkbox Option Rows */}
                <div className="flex flex-col justify-between gap-4 sm:col-span-7">
                  <ul className="space-y-2.5">
                    {currentQ.options.map((opt, idx) => {
                      const selected = selectedIds.includes(opt.id);
                      const isCorrect = opt.isCorrect;
                      // a right answer the learner did not pick is shown, but as missed, never as if it had been chosen
                      const missed = isSubmitted && isCorrect && !selected;

                      let rowClass =
                        "border-[#DFD1C2] bg-white hover:border-[#9F1239]/50 text-[#24191C]";
                      let boxClass = "border-[#CBB8A6] bg-white";

                      if (!isSubmitted && selected) {
                        rowClass = "border-[#9F1239] bg-rose-50/45 text-[#24191C]";
                        boxClass = "border-[#9F1239] bg-[#9F1239] text-white";
                      } else if (isSubmitted) {
                        if (missed) {
                          rowClass = "border-2 border-amber-500 bg-amber-100 text-amber-950 shadow-[0_0_0_3px_rgba(245,158,11,0.22)]";
                          boxClass = "border-amber-500 bg-amber-500 text-white";
                        } else if (isCorrect) {
                          rowClass = "border-emerald-600 bg-emerald-50 text-emerald-950";
                          boxClass = "border-emerald-600 bg-emerald-600 text-white";
                        } else if (selected && !isCorrect) {
                          rowClass = "border-rose-700 bg-rose-50 text-rose-950";
                          boxClass = "border-rose-700 bg-rose-700 text-white";
                        } else {
                          rowClass = "border-[#E6DDD3] bg-white/60 text-[#8C7F80]";
                        }
                      }

                      const isMeaning = opt.lang === "vi";

                      return (
                        <li key={opt.id}>
                          <button
                            type="button"
                            disabled={isSubmitted}
                            onClick={() => toggleOption(opt.id)}
                            aria-pressed={selected}
                            className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors disabled:cursor-default ${rowClass}`}
                          >
                            {/* Square Checkbox */}
                            <span
                              style={{ borderRadius: "4px" }}
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border-2 transition-colors ${boxClass}`}
                            >
                              {isSubmitted ? (
                                missed ? (
                                  <span className="text-xs font-black leading-none">!</span>
                                ) : isCorrect ? (
                                  <Check className="h-3.5 w-3.5" />
                                ) : selected ? (
                                  <X className="h-3.5 w-3.5" />
                                ) : null
                              ) : selected ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : null}
                            </span>

                            {/* Number keycap */}
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#F3E6D8] font-mono text-xs font-extrabold text-[#7A1B2E]">
                              {idx + 1}
                            </span>

                            {/* Option Text */}
                            <span className="min-w-0 flex-1 truncate text-sm font-bold">
                              {opt.text}
                            </span>

                            {missed && (
                              <span className="shrink-0 rounded-md bg-amber-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                                {t("Bỏ sót")}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>

                  {/* Footer Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6D6C8] pt-3">
                    {isSubmitted && submissionResult ? (
                      <span
                        role="status"
                        className={`text-xs font-bold ${
                          submissionResult === "perfect" ? "text-emerald-700" : submissionResult === "partial" ? "text-amber-700" : "text-rose-700"
                        }`}
                      >
                        {submissionResult === "perfect"
                          ? t("Chính xác: đủ {b} đáp án", { b: currentQ.correctAnswersCount })
                          : submissionResult === "partial"
                            ? t("Đúng một phần: bạn tìm được {a}/{b} đáp án, còn bỏ sót {missing}", {
                                a: selectedIds.length,
                                b: currentQ.correctAnswersCount,
                                missing: currentQ.correctAnswersCount - selectedIds.length,
                              })
                            : t("Chưa đúng: có đáp án bạn chọn sai")}
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-[#6E5D57]">
                        {t("Đã chọn {a}/{b} đáp án · phím 1–4", {
                          a: selectedIds.length,
                          b: currentQ.correctAnswersCount,
                        })}
                      </span>
                    )}

                    {!isSubmitted ? (
                      <button
                        type="button"
                        disabled={selectedIds.length === 0}
                        onClick={handleSubmitAnswer}
                        className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9F1239] px-5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#7A1B2E] disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
                      >
                        {t("Xác nhận đáp án")}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleNextQuestion}
                        className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9F1239] px-5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#7A1B2E]"
                      >
                        {currentIndex + 1 < questions.length
                          ? t("Câu tiếp theo")
                          : t("Xem tổng kết")}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* Completion Cream Modal */}
      {isGameOver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-[#D9C9B8] bg-[#FAF5F0] shadow-2xl">
            <div className="border-b border-[#E6D6C8] bg-gradient-to-br from-[#F3EAE3] via-[#FAF5F0] to-amber-50/70 px-6 py-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#9F1239] text-white shadow-md">
                <Trophy className="h-7 w-7 text-[#FDE68A]" />
              </div>
              <h2 className="mt-3 text-2xl font-extrabold text-[#24191C]">
                {perfectCount === questions.length ? t("Trọn vẹn!") : t("Làm tốt lắm!")}
              </h2>
              <p className="mt-1 text-sm text-[#6E5D57]">
                {t("Hoàn thành phiếu trắc nghiệm đa đáp án")}
              </p>
            </div>

            <div className="space-y-4 p-6">
              <dl className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-2xl border border-[#E0CDB8] bg-white p-3.5">
                  <dt className="text-[11px] font-bold uppercase text-[#6E5D57]">{t("Tổng điểm")}</dt>
                  <dd className="mt-0.5 text-2xl font-black tabular-nums text-[#8C2332]">{score}</dd>
                </div>
                <div className="rounded-2xl border border-[#E0CDB8] bg-white p-3.5">
                  <dt className="text-[11px] font-bold uppercase text-[#6E5D57]">{t("Trả lời đúng")}</dt>
                  <dd className="mt-0.5 text-2xl font-black tabular-nums text-emerald-700">
                    {perfectCount}/{questions.length}
                  </dd>
                </div>
              </dl>

              {perfectCount === questions.length && (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t("Tuyệt vời — không có từ nào bị bỏ sót!")}</span>
                </div>
              )}

              <div className="flex flex-wrap gap-2.5 pt-1">
                {onBackToSetup && (
                  <button
                    type="button"
                    onClick={onBackToSetup}
                    className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center rounded-xl border border-[#D9C9B8] bg-white px-4 text-sm font-bold text-[#24191C] hover:bg-[#F3EAE3]"
                  >
                    {t("Chọn trò khác")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={initQuestions}
                  className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9F1239] px-5 text-sm font-bold text-white shadow-sm hover:bg-[#7A1B2E]"
                >
                  <RotateCcw className="h-4 w-4" />
                  {t("Làm lại phiếu mới")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
