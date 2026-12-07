"use client";

import { useEffect, useState, useCallback } from "react";
import { addFarmStars } from "@/lib/farmSystem";
import { SpacedWordItem, analyzeWordStructure } from "@/lib/spacedRepetition";
import { playEffectSound } from "./shared";
import { TOEIC_SYNONYM_PAIRS } from "./SynonymBlockBlastGame";
import { ownId, wordAndSynonyms } from "@/lib/vocabulary/games";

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
  onSpeech,
  onBackToSetup,
  onWordAnswered,
  onGameComplete,
}: {
  wordPool: SpacedWordItem[];
  soundEnabled: boolean;
  onSpeech: (word: string) => void;
  gameInfo?: { gameName: string; folderName: string; totalWords: number };
  onBackToSetup?: () => void;
  onWordAnswered?: (wordItem: SpacedWordItem, isCorrect: boolean) => void;
  onGameComplete?: () => void;
}) {
  const [questions, setQuestions] = useState<MultiSelectQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<"perfect" | "partial" | "wrong" | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [farmStarsEarned, setFarmStarsEarned] = useState(0);
  const [perfectCount, setPerfectCount] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);

  // 1. Build questions list from wordPool
  const initQuestions = useCallback(() => {
    if (!wordPool || wordPool.length === 0) return;

    // Use full wordPool selected by user (e.g. 5, 10, 20, 30, 50, or all 65+)
    const chosenTargets = [...wordPool].sort(() => Math.random() - 0.5);

    const generated: MultiSelectQuestion[] = chosenTargets.map((target) => {
      const analysis = analyzeWordStructure(target.word);
      const headLower = analysis.headword.toLowerCase().trim();

      // Collect correct options
      const correctPool: { text: string; englishWord: string; phonetic?: string; type: "meaning" | "synonym"; badgeLabel?: string }[] = [];

      // A. Meaning chunks from target.meaning
      if (target.meaning) {
        const parts = target.meaning
          .split(/[,;/]|(\s+hoặc\s+)|(\s+và\s+)/)
          .map((p) => (p || "").trim())
          .filter((p) => p.length >= 2 && !["hoặc", "và"].includes(p.toLowerCase()));
        parts.forEach((p) => {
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
      const shuffledCorrect = [...uniqueCorrect].sort(() => Math.random() - 0.5);
      const chosenCorrect = shuffledCorrect.slice(0, Math.min(3, uniqueCorrect.length));

      // Collect distractors from other words in pool
      const distractorCandidates: { text: string; englishWord: string; phonetic?: string }[] = [];
      wordPool.forEach((other) => {
        if (other.id === target.id) return;
        const otherAnalysis = analyzeWordStructure(other.word);
        const otherHead = otherAnalysis.headword.toLowerCase().trim();
        if (otherHead === headLower) return;

        if (other.meaning && !chosenCorrect.some((c) => c.text.toLowerCase() === other.meaning.toLowerCase().trim())) {
          distractorCandidates.push({
            text: other.meaning.trim(),
            englishWord: other.word,
            phonetic: otherAnalysis.phonetic,
          });
        }
        if (otherHead && !chosenCorrect.some((c) => c.text.toLowerCase() === otherHead)) {
          distractorCandidates.push({
            text: otherHead,
            englishWord: other.word,
            phonetic: otherAnalysis.phonetic,
          });
        }
      });

      // Dedup distractors: 3 distractors if 1 correct answer (4 total options); 2-3 if multiple
      const uniqueDistractors: { text: string; englishWord: string; phonetic?: string }[] = [];
      const seenDistractors = new Set<string>();
      [...distractorCandidates].sort(() => Math.random() - 0.5).forEach((d) => {
        const lower = d.text.toLowerCase();
        if (!seenDistractors.has(lower)) {
          seenDistractors.add(lower);
          uniqueDistractors.push(d);
        }
      });
      const neededDistractors = chosenCorrect.length === 1 ? 3 : Math.min(3, Math.max(2, 5 - chosenCorrect.length));
      const taken = new Set(uniqueCorrect.map((c) => c.text.toLowerCase()));
      const chosenDistractors = uniqueDistractors
        .filter((d) => !d.text.toLowerCase().split(/[,;/]/).some((part) => taken.has(part.trim())))
        .slice(0, neededDistractors);

      // Combine options
      const finalOptions: MultiSelectOption[] = [
        ...chosenCorrect.map((c, i) => ({
          id: `opt-correct-${i}-${Date.now()}-${Math.random()}`,
          text: c.text,
          englishWord: c.englishWord || (c.type === "synonym" ? c.text : target.word),
          phonetic: c.phonetic,
          isCorrect: true,
          type: c.type,
          badgeLabel: c.badgeLabel,
        })),
        ...chosenDistractors.map((d, i) => ({
          id: `opt-wrong-${i}-${Date.now()}-${Math.random()}`,
          text: d.text,
          englishWord: d.englishWord,
          phonetic: d.phonetic,
          isCorrect: false,
          type: "distractor" as const,
          badgeLabel: "Đáp án nhiễu",
        })),
      ].sort(() => Math.random() - 0.5);

      return {
        targetWord: target,
        options: finalOptions,
        correctAnswersCount: chosenCorrect.length,
      };
    });

    setQuestions(generated);
    setCurrentIndex(0);
    setSelectedIds([]);
    setIsSubmitted(false);
    setSubmissionResult(null);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setFarmStarsEarned(0);
    setPerfectCount(0);
    setIsGameOver(false);
  }, [wordPool]);

  useEffect(() => {
    initQuestions();
  }, [initQuestions]);

  const currentQ = questions[currentIndex];

  // Auto pronounce target word when switching question
  useEffect(() => {
    if (currentQ?.targetWord) {
      onSpeech(currentQ.targetWord.word);
    }
  }, [currentIndex, currentQ?.targetWord, onSpeech]);

  // Handle option toggle & pronounce English word when selected
  const toggleOption = (id: string) => {
    if (isSubmitted || isGameOver) return;
    playEffectSound("click", soundEnabled);

    const targetOpt = currentQ?.options.find((o) => o.id === id);

    if (currentQ?.correctAnswersCount === 1) {
      // Khi câu hỏi chỉ có 1 đáp án đúng: chọn ngay đáp án đó
      const willBeSelected = !selectedIds.includes(id);
      setSelectedIds(willBeSelected ? [id] : []);
      if (willBeSelected && targetOpt) {
        onSpeech(targetOpt.englishWord || targetOpt.text);
      }
    } else {
      const willBeSelected = !selectedIds.includes(id);
      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
      if (willBeSelected && targetOpt) {
        onSpeech(targetOpt.englishWord || targetOpt.text);
      }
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
      playEffectSound("correct", soundEnabled);
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      if (nextStreak > maxStreak) setMaxStreak(nextStreak);
      const comboMult = nextStreak >= 3 ? 2 : 1;
      const points = 100 * comboMult;
      setScore((s) => s + points);
      const stars = 15;
      setFarmStarsEarned((f) => f + stars);
      addFarmStars(stars);
      setPerfectCount((p) => p + 1);
      setSubmissionResult("perfect");
    } else if (isPartial) {
      playEffectSound("correct", soundEnabled);
      setStreak(1);
      setScore((s) => s + 50);
      const stars = 5;
      setFarmStarsEarned((f) => f + stars);
      addFarmStars(stars);
      setSubmissionResult("partial");
    } else {
      playEffectSound("wrong", soundEnabled);
      setStreak(0);
      setSubmissionResult("wrong");
    }

    // Persist to DB & Leitner
    if (currentQ?.targetWord) {
      onWordAnswered?.(currentQ.targetWord, isAllCorrect);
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
      // Game completed! Bonus farm stars
      setIsGameOver(true);
      playEffectSound("victory", soundEnabled);
      addFarmStars(30);
      setFarmStarsEarned((s) => s + 30);
      onGameComplete?.();
    }
  };

  // Keyboard shortcut support: 1..5 to toggle, Enter to submit/next
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isGameOver) return;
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
        if (e.key === "Enter" || e.key === " ") {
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
      <div className="p-8 text-center text-sm font-bold text-[var(--text-muted)] animate-pulse">
        Đang khởi tạo các câu hỏi trắc nghiệm đa đáp án...
      </div>
    );
  }

  // GAME OVER VIEW
  if (isGameOver) {
    const accuracy = Math.round((perfectCount / Math.max(1, questions.length)) * 100);
    return (
      <div
        className="p-6 sm:p-10 rounded-3xl border shadow-lg text-center max-w-xl mx-auto space-y-6 animate-fade-up"
        style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
      >
        <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-amber-400 to-orange-500 mx-auto flex items-center justify-center text-4xl shadow-lg ring-8 ring-amber-500/20">
          🏆
        </div>

        <div className="space-y-2">
          <h2 className="text-2xl sm:text-3xl font-black text-purple-600 dark:text-purple-400">
            Hoàn Thành Vòng Ôn Tập!
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)]">
            Bạn đã xuất sắc vượt qua toàn bộ câu hỏi trắc nghiệm đa đáp án.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-2xl bg-[var(--bg-muted)] border" style={{ borderColor: "var(--border)" }}>
            <div className="text-[11px] font-bold text-[var(--text-muted)]">Điểm số</div>
            <div className="text-xl font-black text-purple-600 dark:text-purple-400 mt-0.5">{score}</div>
          </div>
          <div className="p-3 rounded-2xl bg-[var(--bg-muted)] border" style={{ borderColor: "var(--border)" }}>
            <div className="text-[11px] font-bold text-[var(--text-muted)]">Chính xác</div>
            <div className="text-xl font-black text-emerald-500 mt-0.5">{accuracy}%</div>
          </div>
          <div className="p-3 rounded-2xl bg-[var(--bg-muted)] border" style={{ borderColor: "var(--border)" }}>
            <div className="text-[11px] font-bold text-[var(--text-muted)]">Chuỗi đỉnh cao</div>
            <div className="text-xl font-black text-rose-500 mt-0.5">🔥 x{maxStreak}</div>
          </div>
          <div className="p-3 rounded-2xl bg-[var(--bg-muted)] border" style={{ borderColor: "var(--border)" }}>
            <div className="text-[11px] font-bold text-[var(--text-muted)]">Sao nông trại</div>
            <div className="text-xl font-black text-amber-500 mt-0.5">⭐ +{farmStarsEarned}</div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={initQuestions}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-sm shadow-md hover:scale-102 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <span>🔄 Chơi lại vòng mới</span>
          </button>
          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              className="w-full sm:w-auto px-6 py-3 rounded-xl border hover:bg-[var(--bg-muted)] font-extrabold text-sm transition-all cursor-pointer flex items-center justify-center gap-2"
              style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
            >
              <span>⚙️ Đổi chế độ chơi</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const analysis = analyzeWordStructure(currentQ.targetWord.word);

  return (
    <div className="w-full max-w-3xl mx-auto space-y-4 animate-fade-up">
      {/* 1. TOP STATUS BAR */}
      <div
        className="p-3.5 sm:p-4 rounded-2xl border shadow-xs flex flex-wrap items-center justify-between gap-3"
        style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
      >
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <span className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)] bg-[var(--bg-muted)] px-3 py-1 rounded-xl border" style={{ borderColor: "var(--border)" }}>
            Câu {currentIndex + 1} / {questions.length}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-amber-500">⭐ {score} pts</span>
            {streak > 1 && (
              <span className="text-xs font-extrabold text-rose-500 animate-pulse">🔥 x{streak}</span>
            )}
            {farmStarsEarned > 0 && (
              <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded-full bg-amber-500/15">
                +{farmStarsEarned} ⭐
              </span>
            )}
          </div>

          {onBackToSetup && (
            <button
              type="button"
              onClick={onBackToSetup}
              className="px-3 py-1.5 rounded-xl border text-xs font-bold hover:bg-[var(--bg-muted)] transition-all cursor-pointer shadow-2xs"
              style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
              title="Quay về màn hình chọn trò chơi"
            >
              ⚙️ Thoát
            </button>
          )}
        </div>
      </div>

      {/* Progress Line */}
      <div className="w-full bg-[var(--border)] h-1.5 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-purple-500 to-indigo-600 transition-all duration-300"
          style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
        />
      </div>

      {/* 2. TARGET WORD CARD */}
      <div
        className="p-6 sm:p-7 rounded-3xl border shadow-sm text-center space-y-3 relative overflow-hidden"
        style={{
          background: "linear-gradient(135deg, rgba(147, 51, 234, 0.05), rgba(59, 130, 246, 0.05))",
          borderColor: "var(--border)",
        }}
      >
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 text-xs font-black uppercase tracking-wide">
          <span>🎯 CHỌN {currentQ.correctAnswersCount} ĐÁP ÁN ĐÚNG</span>
        </div>

        {/* Word Display & Audio Button */}
        <div className="flex items-center justify-center gap-3">
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
            {analysis.headword}
          </h2>
          <button
            type="button"
            onClick={() => onSpeech(currentQ.targetWord.word)}
            className="w-10 h-10 rounded-full bg-purple-500/15 hover:bg-purple-500/25 text-purple-600 dark:text-purple-400 flex items-center justify-center transition-all cursor-pointer shadow-2xs hover:scale-110 active:scale-95"
            title="Nghe phát âm từ vựng"
          >
            🔊
          </button>
        </div>

        {/* Phonetics & Tags */}
        <div className="flex items-center justify-center gap-2 flex-wrap text-xs">
          {analysis.phonetic && (
            <span className="font-mono text-[var(--text-muted)] bg-[var(--bg-muted)] px-2.5 py-0.5 rounded-lg border" style={{ borderColor: "var(--border)" }}>
              {analysis.phonetic}
            </span>
          )}
          {analysis.posTags.map((tag, idx) => (
            <span
              key={idx}
              className="px-2 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-bold uppercase font-mono text-[11px]"
            >
              {tag}
            </span>
          ))}
        </div>

        {currentQ.targetWord.example && (
          <p className="text-xs sm:text-sm italic opacity-75 max-w-lg mx-auto line-clamp-2 pt-1 text-[var(--text-secondary)]">
            &ldquo;{currentQ.targetWord.example}&rdquo;
          </p>
        )}
      </div>

      {/* 3. MULTI-SELECT OPTIONS LIST */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs px-1 font-bold text-[var(--text-muted)]">
          <span>Gợi ý: Nhấn phím [1 - {currentQ.options.length}] hoặc click chuột để chọn</span>
          <span>Đã chọn: {selectedIds.length} đáp án</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {currentQ.options.map((opt, idx) => {
            const isSelected = selectedIds.includes(opt.id);

            // Styling states
            let cardClasses = "p-3 sm:p-3.5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-1.5 text-left relative overflow-hidden ";
            let indicator = null;

            if (!isSubmitted) {
              if (isSelected) {
                cardClasses += "border-purple-500 bg-purple-500/10 shadow-md ring-2 ring-purple-400/30";
              } else {
                cardClasses += "border-[var(--border)] hover:border-purple-300 dark:hover:border-purple-700 hover:bg-[var(--bg-muted)]";
              }
            } else {
              // After Submit State
              if (opt.isCorrect && isSelected) {
                cardClasses += "border-emerald-500 bg-emerald-500/15 text-emerald-950 dark:text-emerald-100 ring-2 ring-emerald-400/40 shadow-sm";
                indicator = (
                  <span className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded-full whitespace-nowrap">
                    ✓ Chính xác
                  </span>
                );
              } else if (opt.isCorrect && !isSelected) {
                cardClasses += "border-amber-500 border-dashed bg-amber-500/10 text-amber-950 dark:text-amber-100 ring-2 ring-amber-400/30";
                indicator = (
                  <span className="text-[11px] font-black text-amber-600 dark:text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded-full whitespace-nowrap">
                    ⚠️ Bị bỏ sót
                  </span>
                );
              } else if (!opt.isCorrect && isSelected) {
                cardClasses += "border-rose-500 bg-rose-500/15 text-rose-950 dark:text-rose-100 ring-2 ring-rose-400/40 shadow-sm";
                indicator = (
                  <span className="text-[11px] font-black text-rose-600 dark:text-rose-400 bg-rose-500/20 px-2 py-0.5 rounded-full whitespace-nowrap">
                    ✕ Chọn sai
                  </span>
                );
              } else {
                cardClasses += "border-[var(--border)] opacity-40 bg-[var(--bg-card)]";
                indicator = (
                  <span className="text-[10px] text-[var(--text-muted)] whitespace-nowrap">
                    ✕ Sai
                  </span>
                );
              }
            }

            return (
              <div key={opt.id} className="relative grid">
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleOption(opt.id)}
                disabled={isSubmitted}
                className={cardClasses}
                style={{
                  background: !isSelected && !isSubmitted ? "var(--bg-card)" : undefined,
                }}
              >
                {/* Hàng 1: Phím số, Checkbox, Từ chính & Nút loa / Kết quả */}
                <div className="flex items-center justify-between gap-2 w-full">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {/* Phím số tắt [1-4] */}
                    <span
                      className="w-5 h-5 bg-[var(--bg-muted)] border text-[10px] font-black text-[var(--text-muted)] flex items-center justify-center select-none shrink-0"
                      style={{ borderColor: "var(--border)", borderRadius: "4px" }}
                      title={`Nhấn phím ${idx + 1} trên bàn phím`}
                    >
                      {idx + 1}
                    </span>

                    {/* Checkbox box: RÕ RÀNG HÌNH VUÔNG CHUẨN CHECKBOX (border-radius: 4px) */}
                    <div
                      className={`w-5.5 h-5.5 border-2 flex items-center justify-center transition-all shrink-0 ${
                        isSubmitted
                          ? opt.isCorrect && isSelected
                            ? "bg-emerald-600 border-emerald-600 text-white shadow-xs"
                            : opt.isCorrect && !isSelected
                            ? "border-amber-500 bg-amber-500/15 text-amber-600 border-dashed"
                            : !opt.isCorrect && isSelected
                            ? "bg-rose-600 border-rose-600 text-white shadow-xs"
                            : "border-[var(--border)] bg-[var(--bg-subtle)] opacity-40"
                          : isSelected
                          ? "bg-purple-600 border-purple-600 text-white shadow-xs scale-105"
                          : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:border-purple-500 shadow-2xs"
                      }`}
                      style={{ borderRadius: "4px" }}
                    >
                      {isSubmitted ? (
                        opt.isCorrect && isSelected ? (
                          <svg className="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        ) : opt.isCorrect && !isSelected ? (
                          <span className="text-[10px] font-black text-amber-600">✓</span>
                        ) : !opt.isCorrect && isSelected ? (
                          <span className="text-xs font-black text-white">✕</span>
                        ) : null
                      ) : isSelected ? (
                        <svg className="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      ) : null}
                    </div>

                    {/* Từ vựng chính */}
                    <span className="font-extrabold text-sm sm:text-base leading-snug break-words">
                      {opt.text}
                    </span>
                  </div>

                  {/* Nút loa & Nhãn kết quả bên phải */}
                  <div className="shrink-0 flex items-center gap-1.5 ml-auto">
                    {indicator}
                  </div>
                </div>

                {/* Hàng 2 (khi đã nộp bài): Toàn bộ thông tin giải nghĩa TRÊN CÙNG 1 HÀNG */}
                {isSubmitted && (opt.englishWord || opt.phonetic || opt.badgeLabel) && (
                  <div className="flex items-center gap-2 pl-9 text-xs flex-wrap pt-0.5">
                    {opt.englishWord && opt.englishWord.toLowerCase() !== opt.text.toLowerCase() && (
                      <span className="text-xs font-bold text-purple-600 dark:text-purple-400 font-mono flex items-center gap-1 shrink-0">
                        <span>🇬🇧</span>
                        <span>{opt.englishWord}</span>
                      </span>
                    )}

                    {opt.phonetic && (
                      <span className="font-mono text-[11px] text-[var(--text-muted)] opacity-80 shrink-0">
                        {opt.phonetic}
                      </span>
                    )}

                    {opt.badgeLabel && (
                      <span className="text-[10px] font-semibold text-[var(--text-muted)] px-2 py-0.5 rounded-full bg-[var(--bg-muted)] border shrink-0" style={{ borderColor: "var(--border)" }}>
                        {opt.badgeLabel}
                      </span>
                    )}
                  </div>
                )}
              </button>
                {/* Only after checking: the English behind a choice shows whether it belongs to the word. */}
                {isSubmitted && (
                  <button
                    type="button"
                    onClick={() => onSpeech(opt.englishWord || opt.text)}
                    className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-blue-500/15 text-xs text-blue-600 hover:bg-blue-500/30 dark:text-blue-400 cursor-pointer"
                    aria-label={`Nghe phát âm: ${opt.englishWord || opt.text}`}
                  >
                    🔊
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. SUBMISSION FEEDBACK & ACTION BUTTONS */}
      {!isSubmitted ? (
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-[var(--text-muted)] font-medium">
            💡 Chọn {currentQ.correctAnswersCount} đáp án đúng, sau đó bấm Xác nhận.
          </div>
          <button
            type="button"
            onClick={handleSubmitAnswer}
            disabled={selectedIds.length === 0}
            className="w-full sm:w-auto px-8 py-3 rounded-2xl font-black text-sm text-white shadow-lg transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 hover:scale-102 active:scale-98 ring-2 ring-purple-400/30"
          >
            <span>Xác nhận đáp án ➔</span>
          </button>
        </div>
      ) : (
        <div
          className="p-5 rounded-2xl border space-y-3 animate-fade-up"
          style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
        >
          {/* Result Banner */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-2xl">
                {submissionResult === "perfect" ? "🎉" : submissionResult === "partial" ? "⚡" : "❌"}
              </span>
              <div>
                <h4 className="font-black text-sm sm:text-base">
                  {submissionResult === "perfect"
                    ? currentQ.correctAnswersCount === 1
                      ? "CHÍNH XÁC! (+15 ⭐)"
                      : "CHÍNH XÁC TUYỆT ĐỐI! (+15 ⭐)"
                    : submissionResult === "partial"
                    ? "ĐÚNG MỘT PHẦN! (+5 ⭐)"
                    : "CHƯA CHÍNH XÁC!"}
                </h4>
                <p className="text-xs text-[var(--text-muted)]">
                  {submissionResult === "perfect"
                    ? currentQ.correctAnswersCount === 1
                      ? "Bạn đã chọn chính xác đáp án đúng!"
                      : `Bạn đã tìm đúng tất cả ${currentQ.correctAnswersCount} đáp án chính xác!`
                    : submissionResult === "partial"
                    ? "Bạn đã chọn đúng một số đáp án nhưng còn bỏ sót hoặc chưa đầy đủ."
                    : "Hãy quan sát đáp án đúng được viền xanh và ghi nhớ nhé."}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleNextQuestion}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl font-extrabold text-sm text-white shadow-md bg-purple-600 hover:bg-purple-700 hover:scale-102 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>{currentIndex + 1 < questions.length ? "Câu tiếp theo ➔" : "Xem tổng kết 🏆"}</span>
              <span className="text-xs opacity-75 font-mono">(Enter)</span>
            </button>
          </div>

          {/* Target Word Explanation Summary */}
          <div className="p-3.5 rounded-xl bg-[var(--bg-muted)] border text-xs space-y-1.5" style={{ borderColor: "var(--border)" }}>
            <div className="font-bold flex items-center gap-2">
              <span className="text-purple-600 dark:text-purple-400 font-black">Giải nghĩa đầy đủ:</span>
              <span className="font-extrabold">{currentQ.targetWord.meaning || "Không có nghĩa"}</span>
            </div>
            {analysis.synonym && (
              <div className="text-[var(--text-muted)]">
                <b>Đồng nghĩa / tương đương:</b> {analysis.synonym}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
