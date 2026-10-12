/**
 * Levenshtein Distance Algorithm for Fuzzy Phrase Matching
 * Audio is processed on-device; never uploaded to server.
 */
export function calculateLevenshteinDistance(a: string, b: string): number {
  const s1 = a.toLowerCase().trim();
  const s2 = b.toLowerCase().trim();

  const m = s1.length;
  const n = s2.length;
  const dp: number[][] = [];

  for (let i = 0; i <= m; i++) {
    dp[i] = [i];
  }
  for (let j = 0; j <= n; j++) {
    dp[0][j] = j;
  }

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (s1[i - 1] === s2[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
  }

  return dp[m][n];
}

/**
 * Checks if spoken speech matches target trigger phrase using Levenshtein distance
 * Supports substring scanning and phonetic tolerance
 */
export function isFuzzyPhraseMatch(spoken: string, target: string, maxDistance = 3): boolean {
  const normSpoken = spoken.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
  const normTarget = target.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();

  // Exact substring check
  if (normSpoken.includes(normTarget)) {
    return true;
  }

  // Full string comparison
  const dist = calculateLevenshteinDistance(normSpoken, normTarget);
  if (dist <= maxDistance) {
    return true;
  }

  // Word n-gram substring comparison
  const spokenWords = normSpoken.split(" ");
  const targetWords = normTarget.split(" ");
  const windowSize = targetWords.length;

  for (let i = 0; i <= spokenWords.length - windowSize; i++) {
    const candidate = spokenWords.slice(i, i + windowSize).join(" ");
    if (calculateLevenshteinDistance(candidate, normTarget) <= maxDistance) {
      return true;
    }
  }

  return false;
}

/**
 * Voice Match State Manager to reduce false positives:
 * - If target phrase is long/distinctive (>= 4 words or >= 18 characters), allows single match.
 * - Otherwise requires phrase twice within 10 seconds.
 */
export class VoiceSosMatcher {
  private lastMatchTime: number = 0;
  private matchCount: number = 0;

  constructor(private targetPhrase: string) {}

  public updatePhrase(phrase: string) {
    this.targetPhrase = phrase;
    this.matchCount = 0;
    this.lastMatchTime = 0;
  }

  public evaluate(spoken: string): { isTriggered: boolean; message: string } {
    const isMatch = isFuzzyPhraseMatch(spoken, this.targetPhrase);
    if (!isMatch) {
      return { isTriggered: false, message: "" };
    }

    const now = Date.now();
    const isLongDistinctive =
      this.targetPhrase.trim().split(" ").length >= 4 || this.targetPhrase.trim().length >= 18;

    // Distinctive long phrases trigger on first detection
    if (isLongDistinctive) {
      return {
        isTriggered: true,
        message: `Long distinctive phrase matched: "${this.targetPhrase}"`,
      };
    }

    // Require phrase twice within 10 seconds (10000ms)
    if (this.lastMatchTime > 0 && now - this.lastMatchTime <= 10000) {
      this.matchCount = 0;
      this.lastMatchTime = 0;
      return {
        isTriggered: true,
        message: `Phrase detected twice within 10s: "${this.targetPhrase}"`,
      };
    } else {
      this.matchCount = 1;
      this.lastMatchTime = now;
      return {
        isTriggered: false,
        message: `Trigger phrase detected once. Repeat within 10 seconds to confirm SOS.`,
      };
    }
  }
}
