/**
 * How a typed answer is compared with the sentence that was dictated: words are lined up (so one missing word does not
 * make everything after it wrong), then each is marked correct, a typo, missing or extra. Used by the listening practice.
 */

export interface WordDiffItem {
  expectedWord: string;
  userWord?: string;
  status: "correct" | "typo" | "missing" | "extra";
}

export function cleanWord(w: string) {
  return w.toLowerCase().replace(/[^a-z0-9']/g, "");
}

export function renderHint(text: string) {
  return text
    .split(/\s+/)
    .map((word) => {
      const clean = cleanWord(word);
      if (clean.length <= 1) return word;
      return word[0] + "_".repeat(Math.max(1, word.length - 1));
    })
    .join(" ");
}

export function wordSimilarity(a: string, b: string): number {
  const ca = cleanWord(a);
  const cb = cleanWord(b);
  if (ca === cb) return 1;
  if (!ca || !cb) return 0;

  const lenA = ca.length;
  const lenB = cb.length;
  const d: number[][] = Array.from({ length: lenA + 1 }, () => Array(lenB + 1).fill(0));
  for (let i = 0; i <= lenA; i++) d[i][0] = i;
  for (let j = 0; j <= lenB; j++) d[0][j] = j;

  for (let i = 1; i <= lenA; i++) {
    for (let j = 1; j <= lenB; j++) {
      const cost = ca[i - 1] === cb[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
    }
  }

  const maxLen = Math.max(lenA, lenB);
  return 1 - d[lenA][lenB] / maxLen;
}

export function computeDictationDiff(expectedText: string, userInput: string) {
  const expectedTokens = expectedText.trim().split(/\s+/).filter(Boolean);
  const userTokens = userInput.trim().split(/\s+/).filter(Boolean);

  if (expectedTokens.length === 0) {
    return { items: [] as WordDiffItem[], accuracy: 0, totalWords: 0, correctWords: 0 };
  }

  const m = expectedTokens.length;
  const n = userTokens.length;

  const MATCH = 3;
  const MISMATCH = 0;
  const INDEL = -2;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i * INDEL;
  for (let j = 0; j <= n; j++) dp[0][j] = j * INDEL;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const isExact = cleanWord(expectedTokens[i - 1]) === cleanWord(userTokens[j - 1]);
      const sim = wordSimilarity(expectedTokens[i - 1], userTokens[j - 1]);
      const score = isExact ? MATCH : (sim > 0.4 ? 1 : MISMATCH);

      dp[i][j] = Math.max(
        dp[i - 1][j - 1] + score,
        dp[i - 1][j] + INDEL,
        dp[i][j - 1] + INDEL
      );
    }
  }

  let i = m;
  let j = n;
  const alignedExpected: (string | null)[] = [];
  const alignedUser: (string | null)[] = [];

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0) {
      const isExact = cleanWord(expectedTokens[i - 1]) === cleanWord(userTokens[j - 1]);
      const sim = wordSimilarity(expectedTokens[i - 1], userTokens[j - 1]);
      const score = isExact ? MATCH : (sim > 0.4 ? 1 : MISMATCH);

      if (dp[i][j] === dp[i - 1][j - 1] + score) {
        alignedExpected.unshift(expectedTokens[i - 1]);
        alignedUser.unshift(userTokens[j - 1]);
        i--;
        j--;
        continue;
      }
    }

    if (i > 0 && (j === 0 || dp[i][j] === dp[i - 1][j] + INDEL)) {
      alignedExpected.unshift(expectedTokens[i - 1]);
      alignedUser.unshift(null);
      i--;
    } else {
      alignedExpected.unshift(null);
      alignedUser.unshift(userTokens[j - 1]);
      j--;
    }
  }

  const items: WordDiffItem[] = [];
  let correctWords = 0;

  for (let k = 0; k < alignedExpected.length; k++) {
    const exp = alignedExpected[k];
    const usr = alignedUser[k];

    if (exp && usr) {
      const isMatch = cleanWord(exp) === cleanWord(usr);
      if (isMatch) {
        correctWords++;
        items.push({ expectedWord: exp, userWord: usr, status: "correct" });
      } else {
        items.push({ expectedWord: exp, userWord: usr, status: "typo" });
      }
    } else if (exp && !usr) {
      items.push({ expectedWord: exp, status: "missing" });
    } else if (!exp && usr) {
      items.push({ expectedWord: "", userWord: usr, status: "extra" });
    }
  }

  const accuracy = Math.round((correctWords / expectedTokens.length) * 100);

  return { items, accuracy, totalWords: expectedTokens.length, correctWords };
}
