const STORAGE_KEY = 'quizora-custom-exam';

export function clampInt(value, min, max) {
  const n = Math.floor(Number(value));
  if (Number.isNaN(n)) return min;
  return Math.min(Math.max(n, min), Math.max(min, max));
}

export function saveCustomConfig(subjectId, { numQuestions, timeLimitMinutes }) {
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ subjectId, numQuestions, timeLimitMinutes })
    );
  } catch {
    /* storage unavailable — the exam falls back to the subject defaults */
  }
}

export function readCustomConfig(subjectId) {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.subjectId !== subjectId) return null;
    return {
      numQuestions: Number(parsed.numQuestions),
      timeLimitMinutes: Number(parsed.timeLimitMinutes),
    };
  } catch {
    return null;
  }
}

export function clearCustomConfig() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* nothing to clear */
  }
}