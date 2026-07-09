const crypto = require("crypto");
const Quiz = require("../models/Quiz");
const QuizAttempt = require("../models/QuizAttempt");
const User = require("../models/User");
const pythonService = require("../services/python.service");
const quizService = require("../services/quiz.service");

exports.generateQuiz = async (req, res) => {
  try {
    const { classId } = req.params;
    const {
      numQuestions = 5, topic = "", difficulty = "medium", title = "",
      modelName = "gemini-2.5-flash", timeLimit = 0, maxAttempts = 1, scoreMode = "highest",
      openAt = null, closeAt = null, allowReview = true,
    } = req.body;

    const dateErr = quizService.validateDates(openAt, closeAt);
    if (dateErr) return res.status(400).json({ message: dateErr });

    const pyRes = await pythonService.generateQuiz({
      collection_name: process.env.RAG_COLLECTION_NAME || "course_materials",
      num_questions: Math.min(10, Math.max(3, Number(numQuestions))),
      topic: String(topic || ""),
      difficulty: ["easy","medium","hard"].includes(difficulty) ? difficulty : "medium",
      model_name: modelName,
    });

    const { questions } = pyRes;
    const autoTitle = title?.trim() || (topic?.trim() ? `Quiz: ${topic.trim()}` : `Quiz ${new Date().toLocaleDateString("vi-VN")}`);

    const quiz = await Quiz.create({
      classId, title: autoTitle,
      topic: String(topic || "").trim(),
      difficulty: ["easy","medium","hard"].includes(difficulty) ? difficulty : "medium",
      createdBy: req.user.email, sourceType: "ai", questions,
      isPublished: false,
      timeLimit: Math.max(0, Number(timeLimit) || 0),
      maxAttempts: Number(maxAttempts) >= 0 ? Number(maxAttempts) : 1,
      scoreMode: ["highest","latest","average"].includes(scoreMode) ? scoreMode : "highest",
      openAt: openAt ? new Date(openAt) : null,
      closeAt: closeAt ? new Date(closeAt) : null,
      allowReview: allowReview !== false,
    });

    res.status(201).json({ quiz });
  } catch (err) {
    res.status(500).json({ message: err.message || "Lỗi server" });
  }
};

exports.createQuiz = async (req, res) => {
  try {
    const { classId } = req.params;
    const {
      title, topic = "", difficulty = "medium", questions,
      isPublished = false, timeLimit = 0, maxAttempts = 1, scoreMode = "highest",
      openAt = null, closeAt = null, allowReview = true,
    } = req.body;

    if (!title?.trim()) return res.status(400).json({ message: "Tên quiz không được để trống." });
    const dateErr = quizService.validateDates(openAt, closeAt);
    if (dateErr) return res.status(400).json({ message: dateErr });
    const validationError = quizService.validateQuestions(questions);
    if (validationError) return res.status(400).json({ message: validationError });

    const quiz = await Quiz.create({
      classId, title: title.trim(),
      topic: String(topic || "").trim(),
      difficulty: ["easy","medium","hard"].includes(difficulty) ? difficulty : "medium",
      createdBy: req.user.email, sourceType: "manual",
      questions: quizService.sanitizeQuestions(questions),
      isPublished: Boolean(isPublished),
      timeLimit: Math.max(0, Number(timeLimit) || 0),
      maxAttempts: Number(maxAttempts) >= 0 ? Number(maxAttempts) : 1,
      scoreMode: ["highest","latest","average"].includes(scoreMode) ? scoreMode : "highest",
      openAt: openAt ? new Date(openAt) : null,
      closeAt: closeAt ? new Date(closeAt) : null,
      allowReview: allowReview !== false,
    });

    res.status(201).json({ quiz });
  } catch (err) {
    res.status(500).json({ message: err.message || "Lỗi server" });
  }
};

exports.listQuizzes = async (req, res) => {
  try {
    const isTeacher = ["teacher", "admin"].includes(req.user.role);
    const filter = isTeacher
      ? { classId: req.params.classId }
      : { classId: req.params.classId, isPublished: true };

    const quizzes = await Quiz.find(filter).sort({ createdAt: -1 }).lean();

    let enriched = quizzes;
    if (isTeacher) {
      const counts = await QuizAttempt.aggregate([
        { $match: { quizId: { $in: quizzes.map(q => q._id) }, status: "completed" } },
        { $group: { _id: { quizId: "$quizId", studentId: "$studentId" }, maxScore: { $max: { $divide: ["$score", "$total"] } } } },
        { $group: { _id: "$_id.quizId", uniqueStudents: { $sum: 1 }, avgScore: { $avg: "$maxScore" } } },
      ]);
      const countMap = Object.fromEntries(counts.map(c => [c._id.toString(), c]));
      enriched = quizzes.map(q => ({
        ...q,
        attemptCount: countMap[q._id.toString()]?.uniqueStudents || 0,
        avgScore: countMap[q._id.toString()]?.avgScore || 0,
      }));
    }

    let studentAttemptMap = {};
    if (!isTeacher) {
      const myAttempts = await QuizAttempt.find({
        quizId: { $in: quizzes.map(q => q._id) },
        studentId: req.user._id,
        status: "completed",
      }).lean();
      for (const a of myAttempts) {
        const qid = a.quizId.toString();
        if (!studentAttemptMap[qid]) studentAttemptMap[qid] = [];
        studentAttemptMap[qid].push(a);
      }
    }

    const sanitized = enriched.map(q => {
      const base = {
        _id: q._id, title: q.title, topic: q.topic, difficulty: q.difficulty,
        sourceType: q.sourceType, createdBy: q.createdBy,
        isPublished: q.isPublished, timeLimit: q.timeLimit,
        maxAttempts: q.maxAttempts, scoreMode: q.scoreMode,
        openAt: q.openAt, closeAt: q.closeAt,
        questionCount: q.questions.length, createdAt: q.createdAt,
        isOpen: quizService.isQuizOpen(q),
      };
      if (isTeacher) return { ...base, attemptCount: q.attemptCount, avgScore: q.avgScore };

      const myList = studentAttemptMap[q._id.toString()] || [];
      const bestAttempt = myList.length ? quizService.getBestScore(myList, q.scoreMode) : null;
      const attemptsUsed = myList.length;
      const attemptsLeft = q.maxAttempts === 0 ? null : Math.max(0, q.maxAttempts - attemptsUsed);
      const outOfAttempts = q.maxAttempts > 0 && attemptsUsed >= q.maxAttempts;
      return { ...base, attemptsUsed, attemptsLeft, outOfAttempts, bestScore: bestAttempt ? { score: bestAttempt.score, total: bestAttempt.total } : null };
    });

    res.json({ quizzes: sanitized });
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

exports.getQuiz = async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.quizId).lean();
    if (!quiz) return res.status(404).json({ message: "Không tìm thấy quiz." });

    const isTeacher = ["teacher", "admin"].includes(req.user.role);
    if (!isTeacher && !quiz.isPublished) return res.status(403).json({ message: "Quiz chưa được mở." });

    const questions = quiz.questions.map((q, idx) => {
      const base = { idx, question: q.question, options: q.options };
      if (isTeacher) return { ...base, answer: q.answer, explanation: q.explanation };
      return base;
    });

    let studentInfo = {};
    if (!isTeacher) {
      const myAttempts = await QuizAttempt.find({ quizId: quiz._id, studentId: req.user._id, status: "completed" }).sort({ attemptNumber: 1 }).lean();
      const attemptsUsed = myAttempts.length;
      const attemptsLeft = quiz.maxAttempts === 0 ? null : Math.max(0, quiz.maxAttempts - attemptsUsed);
      const bestAttempt = myAttempts.length ? quizService.getBestScore(myAttempts, quiz.scoreMode) : null;
      const outOfAttempts = quiz.maxAttempts > 0 && attemptsUsed >= quiz.maxAttempts;
      studentInfo = {
        attemptsUsed, attemptsLeft, canAttempt: true, outOfAttempts,
        bestScore: bestAttempt ? { score: bestAttempt.score, total: bestAttempt.total, attemptNumber: bestAttempt.attemptNumber } : null,
      };
    }

    res.json({ quiz: { ...quiz, questions, ...studentInfo, isOpen: quizService.isQuizOpen(quiz), allowReview: quiz.allowReview } });
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

exports.updateQuiz = async (req, res) => {
  try {
    const {
      title, topic, difficulty, questions, timeLimit, maxAttempts,
      scoreMode, isPublished, openAt, closeAt, allowReview,
    } = req.body;

    if (questions !== undefined) {
      const activeCount = quizService.getActiveSessionCount(req.quiz._id.toString());
      if (activeCount > 0) {
        return res.status(409).json({
          message: `Hiện có ${activeCount} sinh viên đang làm bài. Không thể sửa câu hỏi lúc này. Vui lòng đợi họ nộp xong hoặc reload lại trang.`,
          activeStudents: activeCount,
          canEditMetaOnly: true,
        });
      }
    }

    if (title !== undefined) {
      if (!title.trim()) return res.status(400).json({ message: "Tên quiz không được để trống." });
      req.quiz.title = title.trim();
    }
    if (topic !== undefined) req.quiz.topic = String(topic).trim();
    if (difficulty !== undefined && ["easy","medium","hard"].includes(difficulty)) req.quiz.difficulty = difficulty;
    if (timeLimit !== undefined) req.quiz.timeLimit = Math.max(0, Number(timeLimit) || 0);

    if (maxAttempts !== undefined) {
      const newMax = Number(maxAttempts) >= 0 ? Number(maxAttempts) : 1;

      // Query số lần completed cao nhất của bất kỳ student nào
      const maxCompletedAgg = await QuizAttempt.aggregate([
        { $match: { quizId: req.quiz._id, status: "completed" } },
        { $group: { _id: "$studentId", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 1 },
      ]);
      const highestUsed = maxCompletedAgg[0]?.count ?? 0;
      const activeCount = quizService.getActiveSessionCount(req.quiz._id.toString());

      if (newMax > 0) {
        // Luôn phải >= highestUsed để không làm dữ liệu cũ vi phạm rule
        if (newMax < highestUsed) {
          return res.status(409).json({
            message: `Không thể đặt giới hạn ${newMax} lần — đã có sinh viên hoàn thành ${highestUsed} lần.`,
            highestUsed,
            allowedMin: highestUsed,
            allowedMax: activeCount > 0 ? highestUsed + 1 : null,
          });
        }

        // Khi có sinh viên đang làm: chỉ cho phép highestUsed hoặc highestUsed + 1
        // - highestUsed     : đóng lại, không cho active students nộp thêm sau này
        // - highestUsed + 1 : cho phép active students hoàn thành lượt hiện tại
        if (activeCount > 0 && newMax > highestUsed + 1) {
          return res.status(409).json({
            message: `Hiện có ${activeCount} sinh viên đang làm bài (lượt ${highestUsed + 1}). Chỉ được đặt giới hạn là ${highestUsed} (đóng sau lượt này) hoặc ${highestUsed + 1} (cho phép hoàn thành lượt hiện tại).`,
            activeStudents: activeCount,
            highestUsed,
            allowedValues: [highestUsed, highestUsed + 1],
          });
        }
      }

      req.quiz.maxAttempts = newMax;
    }
    if (scoreMode !== undefined && ["highest","latest","average"].includes(scoreMode)) req.quiz.scoreMode = scoreMode;
    if (isPublished !== undefined) req.quiz.isPublished = Boolean(isPublished);
    
    const finalOpen  = openAt !== undefined ? (openAt ? new Date(openAt) : null) : req.quiz.openAt;
    const finalClose = closeAt !== undefined ? (closeAt ? new Date(closeAt) : null) : req.quiz.closeAt;
    const dateErr = quizService.validateDates(finalOpen, finalClose);
    if (dateErr) return res.status(400).json({ message: dateErr });
    req.quiz.openAt  = finalOpen;
    req.quiz.closeAt = finalClose;
    if (allowReview !== undefined) req.quiz.allowReview = Boolean(allowReview);

    if (questions !== undefined) {
      const err = quizService.validateQuestions(questions);
      if (err) return res.status(400).json({ message: err });
      req.quiz.questions = quizService.sanitizeQuestions(questions);
    }

    await req.quiz.save();
    res.json({ quiz: req.quiz });
  } catch (err) {
    res.status(500).json({ message: err.message || "Lỗi server" });
  }
};

exports.togglePublish = async (req, res) => {
  try {
    req.quiz.isPublished = req.body.isPublished !== false;
    await req.quiz.save();
    res.json({ _id: req.quiz._id, isPublished: req.quiz.isPublished });
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

exports.deleteQuiz = async (req, res) => {
  try {
    quizService.deleteSessionsForQuiz(req.params.quizId);
    await Quiz.findByIdAndDelete(req.params.quizId);
    await QuizAttempt.deleteMany({ quizId: req.params.quizId });
    res.json({ message: "Đã xoá quiz." });
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

exports.startQuiz = async (req, res) => {
  try {
    if (["teacher","admin"].includes(req.user.role)) return res.status(403).json({ message: "Giảng viên không làm bài." });

    const quiz = await Quiz.findById(req.params.quizId).lean();
    if (!quiz) return res.status(404).json({ message: "Không tìm thấy quiz." });
    if (!quiz.isPublished) return res.status(403).json({ message: "Quiz chưa được mở." });
    if (!quizService.isQuizOpen(quiz)) return res.status(403).json({ message: "Quiz không trong thời gian làm bài." });

    const completedAttempts = await QuizAttempt.find({ quizId: quiz._id, studentId: req.user._id, status: "completed" }).lean();
    const attemptsUsed = completedAttempts.length;
    if (quiz.maxAttempts > 0 && attemptsUsed >= quiz.maxAttempts) {
      return res.status(409).json({ message: `Bạn đã dùng hết ${quiz.maxAttempts} lần làm bài.`, attemptsUsed, attemptsLeft: 0 });
    }

    const questionsSnapshot = quiz.questions.map(q => ({
      question: q.question, options: q.options, answer: q.answer, explanation: q.explanation || "",
    }));

    const sessionToken = crypto.randomBytes(32).toString("hex");
    quizService.createSession(sessionToken, {
      quizId: quiz._id.toString(),
      studentId: req.user._id.toString(),
      questionsSnapshot,
      startedAt: Date.now(),       
      timeLimit: quiz.timeLimit,   
    });

    const questionsForStudent = questionsSnapshot.map((q, idx) => ({ idx, question: q.question, options: q.options }));

    res.json({
      sessionToken, questions: questionsForStudent,
      timeLimit: quiz.timeLimit, maxAttempts: quiz.maxAttempts,
      attemptsUsed, attemptsLeft: quiz.maxAttempts === 0 ? null : quiz.maxAttempts - attemptsUsed, allowReview: quiz.allowReview,
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Lỗi server" });
  }
};

exports.submitAttempt = async (req, res) => {
  try {
    if (["teacher","admin"].includes(req.user.role)) return res.status(403).json({ message: "Giảng viên không nộp bài." });

    const quiz = await Quiz.findById(req.params.quizId).lean();
    if (!quiz) return res.status(404).json({ message: "Không tìm thấy quiz." });
    if (!quiz.isPublished) return res.status(403).json({ message: "Quiz chưa được mở." });

    const { answers, timeTaken = 0, status = "completed", sessionToken } = req.body;
    const attemptStatus = ["completed","abandoned"].includes(status) ? status : "completed";

    if (attemptStatus === "abandoned") {
      if (sessionToken) quizService.deleteSession(sessionToken);
      return res.status(200).json({ saved: false, message: "Đã ghi nhận thoát giữa chừng (không tính lần làm bài)." });
    }

    if (!quizService.isQuizOpen(quiz)) return res.status(403).json({ message: "Quiz không trong thời gian làm bài." });

    if (sessionToken) {
      const session = quizService.getSession(sessionToken);
      if (!session) return res.status(410).json({ message: "Phiên làm bài đã hết hạn.", expired: true });
      if (session.quizId !== req.params.quizId || session.studentId !== req.user._id.toString()) return res.status(403).json({ message: "Session token không khớp." });

      const TOLERANCE_SEC = 10;
      if (session.timeLimit > 0) {
        if (Number(timeTaken) > session.timeLimit + TOLERANCE_SEC) req.body.timeTaken = session.timeLimit;
      }

      const { questionsSnapshot } = session;
      const normalizedAnswers = Array.from({ length: questionsSnapshot.length }, (_, i) => typeof answers?.[i] === "number" ? answers[i] : -1);
      const { results, score } = quizService.gradeAttempt(questionsSnapshot, normalizedAnswers);

      const completedCount = await QuizAttempt.countDocuments({ quizId: quiz._id, studentId: req.user._id, status: "completed" });

      // Check maxAttempts tại thời điểm nộp — teacher có thể đã thay đổi sau khi student start
      if (quiz.maxAttempts > 0 && completedCount >= quiz.maxAttempts) {
        quizService.deleteSession(sessionToken);
        return res.status(409).json({
          message: `Giới hạn số lần làm đã thay đổi xuống còn ${quiz.maxAttempts}. Bạn đã hoàn thành ${completedCount} lần nên lượt này không được tính.`,
          attemptsUsed: completedCount,
          attemptsLeft: 0,
        });
      }

      let attempt;
      for (let retry = 0; retry < 3; retry++) {
        const lastDoc = await QuizAttempt.findOne({ quizId: quiz._id, studentId: req.user._id }, { attemptNumber: 1 }, { sort: { attemptNumber: -1 } }).lean();
        const nextAttemptNumber = (lastDoc?.attemptNumber ?? 0) + 1;
        try {
          attempt = await QuizAttempt.create({
            quizId: quiz._id, classId: quiz.classId, studentId: req.user._id, studentEmail: req.user.email,
            attemptNumber: nextAttemptNumber, answers: normalizedAnswers, results, score,
            total: questionsSnapshot.length, timeTaken: Number(req.body.timeTaken) || 0, status: "completed",
          });
          break;
        } catch (e) {
          if (e.code === 11000 && retry < 2) continue; throw e;
        }
      }

      quizService.deleteSession(sessionToken);

      const newUsed = completedCount + 1;
      const attemptsLeft = quiz.maxAttempts === 0 ? null : Math.max(0, quiz.maxAttempts - newUsed);
      const questionsWithAnswers = quiz.allowReview
        ? questionsSnapshot.map((q, i) => ({ idx: i, question: q.question, options: q.options, answer: q.answer, explanation: q.explanation }))
        : questionsSnapshot.map((q, i) => ({ idx: i, question: q.question, options: q.options }));

      return res.status(201).json({ attempt, score, total: questionsSnapshot.length, questions: questionsWithAnswers, attemptsLeft, allowReview: quiz.allowReview, saved: true });
    }
    
    // Nộp bài không có token (fallback)
    const completedAttempts = await QuizAttempt.find({ quizId: quiz._id, studentId: req.user._id, status: "completed" }).lean();
    const attemptsUsed = completedAttempts.length;

    if (quiz.maxAttempts > 0 && attemptsUsed >= quiz.maxAttempts)
      return res.status(409).json({ message: `Bạn đã dùng hết ${quiz.maxAttempts} lần làm bài.`, attemptsUsed, attemptsLeft: 0 });

    const normalizedAnswers = Array.from({ length: quiz.questions.length }, (_, i) => typeof answers?.[i] === "number" ? answers[i] : -1 );
    const lastAttempt = await QuizAttempt.findOne({ quizId: quiz._id, studentId: req.user._id }, { attemptNumber: 1 }, { sort: { attemptNumber: -1 } }).lean();
    const { results, score } = quizService.gradeAttempt(quiz.questions, normalizedAnswers);

    let attempt;
    for (let retry = 0; retry < 3; retry++) {
      const lastDoc = retry === 0 ? lastAttempt : await QuizAttempt.findOne({ quizId: quiz._id, studentId: req.user._id }, { attemptNumber: 1 }, { sort: { attemptNumber: -1 } }).lean();
      const nextAttemptNumber = (lastDoc?.attemptNumber ?? 0) + 1;
      try {
        attempt = await QuizAttempt.create({
          quizId: quiz._id, classId: quiz.classId, studentId: req.user._id, studentEmail: req.user.email,
          attemptNumber: nextAttemptNumber, answers: normalizedAnswers, results, score,
          total: quiz.questions.length, timeTaken: Number(timeTaken) || 0, status: "completed",
        });
        break;
      } catch (e) {
        if (e.code === 11000 && retry < 2) continue; throw e;
      }
    }

    const questionsWithAnswers = quiz.allowReview
      ? quiz.questions.map((q, i) => ({ idx: i, question: q.question, options: q.options, answer: q.answer, explanation: q.explanation }))
      : quiz.questions.map((q, i) => ({ idx: i, question: q.question, options: q.options }));

    const attemptsLeft = quiz.maxAttempts === 0 ? null : Math.max(0, quiz.maxAttempts - (attemptsUsed + 1));
    res.status(201).json({ attempt, score, total: quiz.questions.length, questions: questionsWithAnswers, attemptsLeft, allowReview: quiz.allowReview, saved: true });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: "Lỗi trùng lần làm bài, thử lại.", detail: err.message });
    res.status(500).json({ message: err.message || "Lỗi server" });
  }
};

exports.getMyAttempts = async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.quizId).select("questions maxAttempts scoreMode title allowReview").lean();
    if (!quiz) return res.status(404).json({ message: "Không tìm thấy quiz." });

    const attempts = await QuizAttempt.find({ quizId: req.params.quizId, studentId: req.user._id }).sort({ attemptNumber: 1 }).lean();
    const completedAttempts = attempts.filter(a => a.status === "completed");
    const best = completedAttempts.length ? quizService.getBestScore(completedAttempts, quiz.scoreMode) : null;
    const attemptsUsed = completedAttempts.length;
    const outOfAttempts = quiz.maxAttempts > 0 && attemptsUsed >= quiz.maxAttempts;

    const questionsWithAnswers = quiz.allowReview
      ? quiz.questions.map((q, i) => ({ idx: i, question: q.question, options: q.options, answer: q.answer, explanation: q.explanation }))
      : quiz.questions.map((q, i) => ({ idx: i, question: q.question, options: q.options }));

    res.json({
      attempts: completedAttempts, best, questions: questionsWithAnswers,
      maxAttempts: quiz.maxAttempts, scoreMode: quiz.scoreMode, attemptsUsed, outOfAttempts, allowReview: quiz.allowReview,
    });
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

exports.getAllAttempts = async (req, res) => {
  try {
    const quiz = req.quiz;
    const attempts = await QuizAttempt.find({ quizId: quiz._id }).sort({ studentId: 1, attemptNumber: 1 }).lean();

    const userIds = [...new Set(attempts.map(a => a.studentId?.toString()).filter(Boolean))];
    const users = await User.find({ _id: { $in: userIds } }).select("name email").lean();
    const userMap = Object.fromEntries(users.map(u => [u._id.toString(), u]));

    const byStudent = {};
    for (const a of attempts) {
      const sid = a.studentId?.toString();
      if (!sid) continue;
      if (!byStudent[sid]) byStudent[sid] = { studentName: userMap[sid]?.name || a.studentEmail || "—", email: a.studentEmail, attempts: [] };
      byStudent[sid].attempts.push({ ...a, studentName: byStudent[sid].studentName });
    }

    const studentSummaries = Object.values(byStudent).map(s => {
      const completed = s.attempts.filter(a => a.status === "completed");
      const best = completed.length ? quizService.getBestScore(completed, quiz.scoreMode) : null;
      return { studentName: s.studentName, email: s.email, totalAttempts: s.attempts.length, bestScore: best?.score ?? 0, total: quiz.questions.length, attempts: s.attempts };
    }).sort((a, b) => b.bestScore - a.bestScore);

    const completedAttempts = attempts.filter(a => a.status === "completed");
    const questionStats = quiz.questions.map((q, qi) => {
      const correctCount = completedAttempts.filter(a => a.results?.[qi]?.isCorrect).length;
      return { idx: qi, question: q.question, correctRate: completedAttempts.length ? Math.round((correctCount / completedAttempts.length) * 100) : 0 };
    }).sort((a, b) => a.correctRate - b.correctRate);

    const passCount = studentSummaries.filter(s => s.bestScore / s.total >= 0.7).length;
    const avgScorePercent = studentSummaries.length ? Math.round((studentSummaries.reduce((s, a) => s + a.bestScore / a.total, 0) / studentSummaries.length) * 100) : 0;
    const activeCount = quizService.getActiveSessionCount(quiz._id.toString());

    res.json({
      quiz: { _id: quiz._id, title: quiz.title, total: quiz.questions.length, maxAttempts: quiz.maxAttempts, scoreMode: quiz.scoreMode },
      students: studentSummaries,
      stats: { uniqueStudents: studentSummaries.length, completedAttempts: completedAttempts.length, passCount, avgScorePercent, questionStats },
      activeStudents: activeCount,
    });
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

exports.getClassQuizStats = async (req, res) => {
  try {
    const quizzes = await Quiz.find({ classId: req.params.classId }).lean();
    const quizIds = quizzes.map(q => q._id);
    const attempts = await QuizAttempt.find({ quizId: { $in: quizIds }, status: "completed" }).lean();

    const studentIds = [...new Set(attempts.map(a => a.studentId?.toString()).filter(Boolean))];
    const users = await User.find({ _id: { $in: studentIds } }).select("name email").lean();
    const userMap = Object.fromEntries(users.map(u => [u._id.toString(), u]));

    const studentQuizMap = {};
    for (const a of attempts) {
      const sid = a.studentId?.toString(); if (!sid) continue;
      const qid = a.quizId?.toString();
      if (!studentQuizMap[sid]) studentQuizMap[sid] = {};
      if (!studentQuizMap[sid][qid] || a.score > studentQuizMap[sid][qid].score) studentQuizMap[sid][qid] = a;
    }

    const studentStats = Object.entries(studentQuizMap).map(([sid, quizBests]) => {
      const bestAttempts = Object.values(quizBests);
      const totalScore = bestAttempts.reduce((s, a) => s + a.score, 0);
      const totalMax   = bestAttempts.reduce((s, a) => s + a.total, 0);
      return {
        studentId: sid, studentName: userMap[sid]?.name || "—", email: userMap[sid]?.email || "—",
        quizzesDone: bestAttempts.length, avgPercent: totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0,
      };
    }).sort((a, b) => b.avgPercent - a.avgPercent);

    res.json({
      totalQuizzes: quizzes.length, publishedQuizzes: quizzes.filter(q => q.isPublished).length,
      totalAttempts: attempts.length, studentStats,
    });
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};