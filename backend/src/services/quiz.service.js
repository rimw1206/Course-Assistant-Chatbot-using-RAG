// ── HELPERS / VALIDATORS ──────────────────────────────────────

const validateQuestions = (questions) => {
  if (!Array.isArray(questions) || questions.length === 0) return "Cần ít nhất 1 câu hỏi.";
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    if (!q.question?.trim()) return `Câu ${i + 1}: Thiếu nội dung câu hỏi.`;
    if (!Array.isArray(q.options) || q.options.length !== 4) return `Câu ${i + 1}: Phải có đúng 4 lựa chọn.`;
    if (q.options.some(o => !String(o).trim())) return `Câu ${i + 1}: Lựa chọn không được để trống.`;
    if (typeof q.answer !== "number" || ![0, 1, 2, 3].includes(q.answer)) return `Câu ${i + 1}: Đáp án phải là 0–3.`;
  }
  return null;
};

const sanitizeQuestions = (questions) => questions.map(q => ({
  question: String(q.question).trim(),
  options: q.options.map(o => String(o).trim()),
  answer: Number(q.answer),
  explanation: String(q.explanation || "").trim(),
}));

const validateDates = (openAt, closeAt) => {
  if (openAt && closeAt) {
    const o = new Date(openAt), c = new Date(closeAt);
    if (!isNaN(o) && !isNaN(c) && c <= o)
      return "Thời gian đóng phải sau thời gian mở.";
  }
  return null;
};

const isQuizOpen = (quiz) => {
  const now = new Date();
  if (quiz.openAt && now < new Date(quiz.openAt)) return false;
  if (quiz.closeAt && now > new Date(quiz.closeAt)) return false;
  return true;
};

const getBestScore = (attempts, scoreMode) => {
  if (!attempts.length) return null;
  if (scoreMode === "highest") return attempts.reduce((best, a) => a.score > best.score ? a : best);
  if (scoreMode === "latest") return attempts[attempts.length - 1];
  if (scoreMode === "average") {
    const avg = attempts.reduce((s, a) => s + a.score, 0) / attempts.length;
    const rounded = Math.round(avg * 10) / 10;
    const base = attempts[attempts.length - 1];
    return { ...base, score: rounded, _isSynthetic: true };
  }
  return attempts[attempts.length - 1];
};

const gradeAttempt = (questions, answers) => {
  const results = questions.map((q, i) => ({
    questionIdx: i,
    selected: typeof answers[i] === "number" ? answers[i] : -1,
    correct: q.answer,
    isCorrect: answers[i] === q.answer,
    explanation: q.explanation,
  }));
  const score = results.filter(r => r.isCorrect).length;
  return { results, score };
};

// ── SESSION MANAGEMENT ─────────────────────────────────────────

const SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4 giờ
const activeSessions = new Map();

// Dọn dẹp session
const startSessionCleanup = () => {
  setInterval(() => {
    const now = Date.now();
    for (const [token, data] of activeSessions) {
      if (now - data.startedAt > SESSION_TTL_MS) {
        activeSessions.delete(token);
      }
    }
  }, 30 * 60 * 1000);
};

const createSession = (token, data) => {
  activeSessions.set(token, data);
};

const getSession = (token) => {
  return activeSessions.get(token);
};

const deleteSession = (token) => {
  activeSessions.delete(token);
};

const deleteSessionsForQuiz = (quizIdStr) => {
  for (const [token, data] of activeSessions) {
    if (data.quizId === quizIdStr) activeSessions.delete(token);
  }
};

const getActiveSessionCount = (quizIdStr) => {
  let count = 0;
  for (const [, data] of activeSessions) {
    if (data.quizId === quizIdStr) count++;
  }
  return count;
};

module.exports = {
  validateQuestions,
  sanitizeQuestions,
  validateDates,
  isQuizOpen,
  getBestScore,
  gradeAttempt,
  startSessionCleanup,
  createSession,
  getSession,
  deleteSession,
  deleteSessionsForQuiz,
  getActiveSessionCount,
};
