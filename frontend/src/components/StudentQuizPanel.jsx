// components/StudentQuizPanel.jsx
// Quiz panel cho sinh viên — dùng trong StudentChat.jsx
// Gắn vào: import StudentQuizPanel from "./StudentQuizPanel";
//          <StudentQuizPanel classId={classId} />
//
// Tích hợp đầy đủ 4 fix:
//  FIX #1 — sendBeacon khi reload/đóng tab → không trừ lượt
//  FIX #2 — gọi /start trước khi làm bài, lock quota tại thời điểm bắt đầu
//  FIX #3 — timeTaken tính từ startTime server-side, clamp khi nộp
//  FIX #4 — câu hỏi snapshot tại /start, chấm theo snapshot

import { useEffect, useState, useRef, useCallback } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faListCheck, faRotateRight, faClock,
  faTriangleExclamation, faCircleCheck, faCircleXmark,
} from "@fortawesome/free-solid-svg-icons";

const FONT = "'Bricolage Grotesque', system-ui, Arial, sans-serif";
const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const authH = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

const fmtTime = (s) =>
  `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

// Generic Neo-Brutalism button click handlers
const btnHover = (e) => {
  e.currentTarget.style.transform = "translate(2px,2px)";
  e.currentTarget.style.boxShadow = "2px 2px 0 #000";
};
const btnLeave = (e) => {
  e.currentTarget.style.transform = "translate(0,0)";
  e.currentTarget.style.boxShadow = "4px 4px 0 #000";
};
const btnDown = (e) => {
  e.currentTarget.style.transform = "translate(4px,4px)";
  e.currentTarget.style.boxShadow = "0 0 0 #000";
};
const btnUp = (e) => {
  e.currentTarget.style.transform = "translate(2px,2px)";
  e.currentTarget.style.boxShadow = "2px 2px 0 #000";
};

const DIFFICULTY_LABEL = { easy: "Dễ", medium: "Trung bình", hard: "Khó" };
const DIFFICULTY_COLOR = { easy: "#b8ff9f", medium: "#ffe500", hard: "#ffb4b4" };
const SCORE_MODE_LABEL = { highest: "Điểm cao nhất", latest: "Lần cuối", average: "Trung bình" };

const getQuizTimeStatus = (q) => {
  const now = new Date();
  if (q.openAt && now < new Date(q.openAt)) return "not_yet";
  if (q.closeAt && now > new Date(q.closeAt)) return "closed";
  return "open";
};

// ─────────────────────────────────────────────────────────────
const StudentQuizPanel = ({ classId }) => {
  const [view, setView] = useState("list"); // "list" | "doing" | "result"
  const [quizzes, setQuizzes] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingQuiz, setLoadingQuiz] = useState(false);

  // Khi làm bài
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [selected, setSelected] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // FIX #2 + #4: session token từ /start
  const [sessionToken, setSessionToken] = useState(null);
  const sessionTokenRef = useRef(null);

  // FIX #3: startTime tại thời điểm bắt đầu
  const startTimeRef = useRef(null);

  // Timer
  const [elapsed, setElapsed] = useState(0);
  const [timeExpired, setTimeExpired] = useState(false);
  const timerRef = useRef(null);
  const selectedRef = useRef([]);
  const autoSubmittingRef = useRef(false);
  const submittingRef = useRef(false);
  const activeQuizRef = useRef(null);
  selectedRef.current = selected;
  activeQuizRef.current = activeQuiz;
  sessionTokenRef.current = sessionToken;

  // Kết quả
  const [resultAttempt, setResultAttempt] = useState(null);
  const [resultQuestions, setResultQuestions] = useState([]);
  const [myAttempts, setMyAttempts] = useState([]);
  const [viewingAttemptIdx, setViewingAttemptIdx] = useState(null);

  // ── Fetch danh sách quiz ───────────────────────────────────
  const fetchQuizzes = useCallback(async () => {
    if (!classId) return;
    setLoadingList(true);
    try {
      const r = await fetch(`${API}/classes/${classId}/quizzes`, { headers: authH() });
      if (r.ok) { const d = await r.json(); setQuizzes(d.quizzes || []); }
    } catch { /* ignore */ }
    finally { setLoadingList(false); }
  }, [classId]);

  useEffect(() => { fetchQuizzes(); }, [fetchQuizzes]);

  // ── FIX #2 + #4: Mở quiz qua /start ──────────────────────
  const openQuiz = async (quiz) => {
    setLoadingQuiz(true);
    try {
      const r = await fetch(`${API}/quizzes/${quiz._id}/start`, {
        method: "POST",
        headers: { ...authH(), "Content-Type": "application/json" },
      });
      const data = await r.json();
      if (!r.ok) { alert(data.message || "Không thể bắt đầu quiz."); return; }

      setSessionToken(data.sessionToken);
      sessionTokenRef.current = data.sessionToken;
      startTimeRef.current = Date.now();  // FIX #3

      setActiveQuiz({
        ...quiz,
        timeLimit: data.timeLimit,
        maxAttempts: data.maxAttempts,
        attemptsLeft: data.attemptsLeft,
        outOfAttempts: false,
        allowReview: data.allowReview !== false,
      });
      setQuestions(data.questions || []);
      setSelected(new Array((data.questions || []).length).fill(null));
      setElapsed(0);
      setTimeExpired(false);
      autoSubmittingRef.current = false;
      setView("doing");
    } catch (e) { alert(e.message); }
    finally { setLoadingQuiz(false); }
  };

  // ── Timer ──────────────────────────────────────────────────
  useEffect(() => {
    if (view !== "doing" || !activeQuiz) return;
    clearInterval(timerRef.current);
    autoSubmittingRef.current = false;
    timerRef.current = setInterval(() => {
      setElapsed(prev => {
        const next = prev + 1;
        const aq = activeQuizRef.current;
        if (aq?.timeLimit > 0 && next >= aq.timeLimit) {
          clearInterval(timerRef.current);
          setTimeExpired(true);
          if (!autoSubmittingRef.current && !submittingRef.current && !aq.outOfAttempts) {
            autoSubmittingRef.current = true;
            submittingRef.current = true; // guard ngay lập tức trước setTimeout để tránh double-submit
            setTimeout(() => handleSubmit({ isAutoSubmit: true, elapsedOverride: next }), 100);
          }
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, activeQuiz?._id]);

  // ── FIX #1: sendBeacon khi đóng/reload tab ────────────────
  useEffect(() => {
    if (view !== "doing" || !activeQuiz) return;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "Bài đang làm sẽ không được lưu nếu bạn thoát.";
      const token = sessionTokenRef.current;
      if (token) {
        const blob = new Blob(
          [JSON.stringify({ answers: selectedRef.current.map(a => a ?? -1), status: "abandoned", sessionToken: token })],
          { type: "application/json" }
        );
        navigator.sendBeacon(`${API}/quizzes/${activeQuizRef.current?._id}/attempts`, blob);
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [view, activeQuiz]);

  // ── Submit ─────────────────────────────────────────────────
  const handleSubmit = useCallback(async ({ isAutoSubmit = false, elapsedOverride } = {}) => {
    // isAutoSubmit: submittingRef đã được set bởi caller — bỏ qua guard để không bị block
    if (!isAutoSubmit && submittingRef.current) return;
    if (!activeQuiz) return;
    if (activeQuiz.outOfAttempts) {
      if (!isAutoSubmit) alert("Bạn đã dùng hết số lần làm bài.");
      return;
    }
    const finalAnswers = selectedRef.current;
    const unanswered = finalAnswers.filter(s => s === null).length;
    if (!isAutoSubmit && unanswered > 0) {
      if (!window.confirm(`Bạn còn ${unanswered} câu chưa trả lời. Nộp bài ngay?`)) return;
    }
    clearInterval(timerRef.current);
    submittingRef.current = true;
    setSubmitting(true);

    // FIX #3: timeTaken từ wall-clock thực tế
    const timeTaken = startTimeRef.current
      ? Math.round((Date.now() - startTimeRef.current) / 1000)
      : (elapsedOverride ?? elapsed);

    try {
      const r = await fetch(`${API}/quizzes/${activeQuiz._id}/attempts`, {
        method: "POST",
        headers: { ...authH(), "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: finalAnswers.map(a => a ?? -1),
          timeTaken,
          status: "completed",
          sessionToken: sessionTokenRef.current,  // FIX #2+#4
        }),
      });
      const data = await r.json();

      // FIX #2: session hết hạn (tab mở >4h hoặc server restart)
      if (r.status === 410) {
        alert(data.message || "Phiên làm bài đã hết hạn. Vui lòng tải lại trang và làm bài mới.");
        setView("list");
        return;
      }
      if (!r.ok) throw new Error(data.message);

      setResultAttempt(data.attempt);
      setResultQuestions(data.questions || []);
      setActiveQuiz(prev => ({
        ...prev,
        allowReview: data.allowReview !== false,
        outOfAttempts: data.attemptsLeft === 0,
      }));
      setQuizzes(prev => prev.map(q => {
        if (q._id !== activeQuiz._id) return q;
        const newUsed = (q.attemptsUsed || 0) + 1;
        return { ...q, attemptsUsed: newUsed, attemptsLeft: data.attemptsLeft, outOfAttempts: q.maxAttempts > 0 && newUsed >= q.maxAttempts };
      }));
      setSessionToken(null);
      sessionTokenRef.current = null;
      setView("result");
    } catch (e) { alert(e.message || "Lỗi nộp bài."); }
    finally {
      submittingRef.current = false;
      autoSubmittingRef.current = false;
      setSubmitting(false);
    }
  }, [activeQuiz, elapsed]);

  // ── Thoát giữa chừng ──────────────────────────────────────
  const exitQuiz = async () => {
    clearInterval(timerRef.current);
    setTimeExpired(false);
    autoSubmittingRef.current = false;
    const token = sessionTokenRef.current;
    if (token) {
      try {
        await fetch(`${API}/quizzes/${activeQuizRef.current?._id}/attempts`, {
          method: "POST",
          headers: { ...authH(), "Content-Type": "application/json" },
          body: JSON.stringify({ answers: selectedRef.current.map(a => a ?? -1), status: "abandoned", sessionToken: token }),
        });
      } catch { /* ignore */ }
      setSessionToken(null);
      sessionTokenRef.current = null;
    }
    setView("list");
  };

  // ── Xem lịch sử ───────────────────────────────────────────
  const viewHistory = async (quiz) => {
    setLoadingQuiz(true);
    try {
      const r = await fetch(`${API}/quizzes/${quiz._id}/my-attempts`, { headers: authH() });
      const data = await r.json();
      if (!r.ok) { alert(data.message); return; }
      const completedAttempts = data.attempts || [];
      setActiveQuiz({ ...quiz, outOfAttempts: data.outOfAttempts, allowReview: data.allowReview !== false });
      setMyAttempts(completedAttempts);
      setResultQuestions(data.questions || []);
      // Luôn trỏ về lần cuối trong mảng completedAttempts — không dùng index hardcode
      const lastIdx = completedAttempts.length - 1;
      setViewingAttemptIdx(lastIdx >= 0 ? lastIdx : null);
      setResultAttempt(completedAttempts[lastIdx] || null);
      setView("result");
    } catch (e) { alert(e.message); }
    finally { setLoadingQuiz(false); }
  };

  const timeRemaining = activeQuiz?.timeLimit > 0 ? Math.max(0, activeQuiz.timeLimit - elapsed) : null;
  const timePercent = activeQuiz?.timeLimit > 0 ? Math.max(0, ((timeRemaining ?? 0) / activeQuiz.timeLimit) * 100) : 100;
  const timeWarning = timeRemaining !== null && timeRemaining <= 60 && !timeExpired;

  // ══════════════════════════════════════════════════════════
  // VIEW: LIST
  // ══════════════════════════════════════════════════════════
  if (view === "list") return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <div style={{ borderBottom: "3px solid #000", background: "#b8ff9f", padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", boxShadow: "0 4px 0 #000" }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900, textTransform: "uppercase" }}>
          <FontAwesomeIcon icon={faListCheck} style={{ marginRight: 8 }} />Bài kiểm tra
        </h2>
        <button
          onClick={fetchQuizzes}
          onMouseEnter={btnHover}
          onMouseLeave={btnLeave}
          onMouseDown={btnDown}
          onMouseUp={btnUp}
          style={{
            border: "2px solid #000",
            background: "#fff",
            padding: "5px 10px",
            fontWeight: 900,
            cursor: "pointer",
            boxShadow: "4px 4px 0 #000",
            transition: "all 0.1s ease",
          }}
        >
          <FontAwesomeIcon icon={faRotateRight} />
        </button>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: 14, background: "#fff" }}>
        {loadingList
          ? <p style={{ textAlign: "center", color: "#888", fontWeight: 700, padding: 32 }}>Đang tải...</p>
          : quizzes.length === 0
            ? <div style={{ textAlign: "center", padding: 48 }}>
              <p style={{ fontSize: 40, margin: "0 0 12px" }}>📋</p>
              <p style={{ fontWeight: 700, color: "#aaa", fontSize: 14 }}>Chưa có bài kiểm tra nào được mở.</p>
            </div>
            : <div style={{ display: "grid", gap: 12 }}>
              {quizzes.map(q => {
                const canEnter = q.isOpen;
                const hasDone = (q.attemptsUsed || 0) > 0;
                const outOf = q.outOfAttempts;
                const attLeft = q.attemptsLeft;
                return (
                  <div key={q._id} style={{ border: "3px solid #000", background: "#fff", boxShadow: "5px 5px 0 #000", padding: 14 }}>
                    <div style={{ marginBottom: 10 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap", marginBottom: 4 }}>
                        <p style={{ margin: 0, fontWeight: 900, fontSize: 15 }}>{q.title}</p>
                        <span style={{ border: "2px solid #000", background: DIFFICULTY_COLOR[q.difficulty] || "#eee", padding: "1px 8px", fontSize: 10, fontWeight: 900, textTransform: "uppercase" }}>
                          {DIFFICULTY_LABEL[q.difficulty]}
                        </span>
                        {!q.isOpen && (() => {
                          const ts = getQuizTimeStatus(q);
                          return ts === "not_yet"
                            ? <span style={{ border: "2px solid #0055aa", background: "#e8f0ff", color: "#0044aa", padding: "1px 8px", fontSize: 10, fontWeight: 900 }}>Chưa mở</span>
                            : <span style={{ border: "2px solid #c00", background: "#fff0f0", color: "#900", padding: "1px 8px", fontSize: 10, fontWeight: 900 }}>Đã đóng</span>;
                        })()}
                        {outOf && q.isOpen && (
                          <span style={{ border: "2px solid #886600", background: "#fffbe6", color: "#886600", padding: "1px 8px", fontSize: 10, fontWeight: 900 }}>Hết lượt</span>
                        )}
                      </div>
                      <p style={{ margin: 0, fontSize: 12, color: "#666", fontWeight: 600 }}>
                        {q.questionCount} câu
                        {q.topic ? ` · ${q.topic}` : ""}
                        {q.timeLimit ? ` · ${Math.floor(q.timeLimit / 60)} phút` : ""}
                        {" · "}
                        {q.maxAttempts > 0 ? `${q.attemptsUsed || 0}/${q.maxAttempts} lần đã làm` : "Không giới hạn lần"}
                      </p>
                      {(q.openAt || q.closeAt) && (
                        <p style={{ margin: "4px 0 0", fontSize: 11, color: "#888", fontWeight: 600 }}>
                          {q.openAt ? `Mở: ${new Date(q.openAt).toLocaleString("vi-VN")}` : ""}
                          {q.openAt && q.closeAt ? " · " : ""}
                          {q.closeAt ? `Đóng: ${new Date(q.closeAt).toLocaleString("vi-VN")}` : ""}
                        </p>
                      )}
                      {q.bestScore && (
                        <p style={{ margin: "4px 0 0", fontSize: 12, fontWeight: 800, color: "#060" }}>
                          Điểm tốt nhất: {q.bestScore.score}/{q.bestScore.total} ({Math.round(q.bestScore.score / q.bestScore.total * 100)}%)
                          <span style={{ fontWeight: 600, color: "#666", marginLeft: 6 }}>· {SCORE_MODE_LABEL[q.scoreMode] || ""}</span>
                        </p>
                      )}
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {canEnter && !outOf && (
                        <button
                          onClick={() => openQuiz(q)}
                          disabled={loadingQuiz}
                          onMouseEnter={btnHover}
                          onMouseLeave={btnLeave}
                          onMouseDown={btnDown}
                          onMouseUp={btnUp}
                          style={{
                            border: "3px solid #000",
                            background: "#ffe500",
                            boxShadow: "4px 4px 0 #000",
                            padding: "8px 18px",
                            fontWeight: 900,
                            fontSize: 13,
                            cursor: loadingQuiz ? "not-allowed" : "pointer",
                            fontFamily: FONT,
                            flex: 1,
                            transition: "all 0.1s ease",
                          }}
                        >
                          {hasDone ? `Làm lại (còn ${attLeft === null ? "∞" : attLeft} lần)` : "Làm bài"}
                        </button>
                      )}
                      {hasDone && (
                        <button
                          onClick={() => viewHistory(q)}
                          disabled={loadingQuiz}
                          onMouseEnter={btnHover}
                          onMouseLeave={btnLeave}
                          onMouseDown={btnDown}
                          onMouseUp={btnUp}
                          style={{
                            border: "2px solid #000",
                            background: outOf ? "#fffbe6" : "#fff",
                            padding: "8px 14px",
                            fontWeight: 800,
                            fontSize: 13,
                            cursor: loadingQuiz ? "not-allowed" : "pointer",
                            fontFamily: FONT,
                            boxShadow: "4px 4px 0 #000",
                            transition: "all 0.1s ease",
                          }}
                        >
                          {outOf ? "Xem kết quả / Đề bài" : "Xem kết quả"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
        }
      </div>
    </div>
  );

  // ══════════════════════════════════════════════════════════
  // VIEW: DOING
  // ══════════════════════════════════════════════════════════
  if (view === "doing") {
    const answeredCount = selected.filter(s => s !== null).length;
    const isOutOfAttempts = activeQuiz?.outOfAttempts;
    const submitDisabled = submitting || isOutOfAttempts;
    const headerBg = timeExpired ? "#ffb4b4" : timeWarning ? "#ff8c42" : isOutOfAttempts ? "#fffbe6" : "#b8ff9f";

    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
        <style>{`
          @keyframes quizPulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
          @keyframes timerFlash { 0%,100%{background:#c00;color:#fff} 50%{background:#fff;color:#c00} }
        `}</style>

        {/* Header */}
        <div style={{ borderBottom: "3px solid #000", background: headerBg, padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, transition: "background 0.4s" }}>
          <div>
            <p style={{ margin: 0, fontSize: 11, fontWeight: 900, textTransform: "uppercase", letterSpacing: 1.2, color: "#444" }}>
              {timeExpired ? "⏰ Hết giờ — Đang tự động nộp..." : isOutOfAttempts ? "⚠️ Hết lượt — Chỉ xem đề" : "Đang làm bài"}
            </p>
            <h2 style={{ margin: "2px 0 0", fontSize: 17, fontWeight: 900 }}>{activeQuiz?.title}</h2>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {timeRemaining !== null && (
              <span style={{
                border: "2px solid #000", padding: "5px 12px", fontWeight: 900, fontSize: 15, fontFamily: "monospace",
                animation: timeExpired ? "timerFlash 0.8s step-start infinite" : timeWarning ? "quizPulse 0.9s ease-in-out infinite" : "none",
                background: timeExpired ? "#c00" : timeWarning ? "#ff8c42" : "#ffe500",
                color: timeExpired ? "#fff" : "#000",
              }}>
                <FontAwesomeIcon icon={faClock} style={{ marginRight: 5 }} />
                {timeExpired ? "HẾT GIỜ" : fmtTime(timeRemaining)}
              </span>
            )}
            {timeRemaining === null && (
              <span style={{ border: "2px solid #000", background: "#fff", padding: "5px 12px", fontWeight: 900, fontSize: 14, fontFamily: "monospace" }}>
                <FontAwesomeIcon icon={faClock} style={{ marginRight: 5 }} />{fmtTime(elapsed)}
              </span>
            )}
            <button
              onClick={exitQuiz}
              onMouseEnter={btnHover}
              onMouseLeave={btnLeave}
              onMouseDown={btnDown}
              onMouseUp={btnUp}
              style={{
                border: "2px solid #000",
                background: "#fff",
                padding: "5px 10px",
                fontWeight: 800,
                fontSize: 12,
                cursor: "pointer",
                fontFamily: FONT,
                boxShadow: "4px 4px 0 #000",
                transition: "all 0.1s ease",
              }}
            >
              ← Thoát
            </button>
          </div>
        </div>

        {/* Progress bar thời gian */}
        {activeQuiz?.timeLimit > 0 && (
          <div style={{ height: 4, background: "#eee" }}>
            <div style={{ height: "100%", background: timeExpired ? "#c00" : timeWarning ? "#ff8c42" : "#b8ff9f", width: `${timeExpired ? 0 : timePercent}%`, transition: "width 1s linear, background 0.5s" }} />
          </div>
        )}

        <div style={{ flex: 1, overflowY: "auto", padding: 16, background: "#fff" }}>
          {/* Banners */}
          {timeExpired && (
            <div style={{ border: "3px solid #c00", background: "#fff0f0", padding: "10px 14px", marginBottom: 14, fontSize: 13, fontWeight: 800, color: "#900", display: "flex", alignItems: "center", gap: 10 }}>
              <FontAwesomeIcon icon={faClock} /> Đã hết thời gian. Hệ thống đang tự động nộp bài...
            </div>
          )}
          {isOutOfAttempts && !timeExpired && (
            <div style={{ border: "2px solid #886600", background: "#fffbe6", padding: "8px 12px", marginBottom: 14, fontSize: 12, fontWeight: 700, color: "#886600", display: "flex", alignItems: "center", gap: 8 }}>
              <FontAwesomeIcon icon={faTriangleExclamation} /> Bạn đã hết lượt làm bài. Đây là chế độ xem lại.
            </div>
          )}
          {!isOutOfAttempts && !timeExpired && (
            <div style={{ border: "2px solid #00668866", background: "#f0faff", padding: "6px 12px", marginBottom: 14, fontSize: 12, fontWeight: 600, color: "#004466", display: "flex", alignItems: "center", gap: 8 }}>
              <FontAwesomeIcon icon={faTriangleExclamation} style={{ color: "#0088aa" }} />
              Thoát trang sẽ KHÔNG tính lần làm bài. Chỉ khi bạn nhấn <b style={{ marginLeft: 4 }}>Nộp bài</b> mới được ghi nhận.
            </div>
          )}

          {/* Câu hỏi */}
          <div style={{ display: "grid", gap: 16 }}>
            {questions.map((q, qi) => (
              <div key={qi} style={{ border: "3px solid #000", padding: 14, background: "#faf7f2" }}>
                <p style={{ margin: "0 0 12px", fontWeight: 900, fontSize: 14, lineHeight: 1.5 }}>
                  <span style={{ display: "inline-block", background: "#000", color: "#ffe500", padding: "1px 8px", marginRight: 8, fontSize: 11, fontWeight: 900 }}>Câu {qi + 1}</span>
                  {q.question}
                </p>
                <div style={{ display: "grid", gap: 7 }}>
                  {q.options.map((opt, oi) => (
                    <button key={oi}
                      onClick={() => {
                        if (timeExpired || isOutOfAttempts) return;
                        const next = [...selected]; next[qi] = oi; setSelected(next);
                      }}
                      onMouseEnter={btnHover}
                      onMouseLeave={btnLeave}
                      onMouseDown={btnDown}
                      onMouseUp={btnUp}
                      style={{
                        textAlign: "left",
                        border: `2px solid ${selected[qi] === oi ? "#000" : "#ccc"}`,
                        background: selected[qi] === oi ? "#9ef0ff" : "#fff",
                        padding: "9px 12px", cursor: (timeExpired || isOutOfAttempts) ? "default" : "pointer",
                        fontFamily: FONT, fontWeight: 700, fontSize: 13,
                        display: "flex", alignItems: "center", gap: 10,
                        boxShadow: "4px 4px 0 #000",
                        transition: "all 0.08s",
                        opacity: (timeExpired || isOutOfAttempts) ? 0.7 : 1,
                      }}>
                      <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 24, height: 24, border: "2px solid #000", background: selected[qi] === oi ? "#000" : "#fff", color: selected[qi] === oi ? "#ffe500" : "#000", fontWeight: 900, fontSize: 11, flexShrink: 0 }}>
                        {["A", "B", "C", "D"][oi]}
                      </span>
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Footer nộp bài */}
          <div style={{ marginTop: 20, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#555" }}>
              {isOutOfAttempts
                ? <span style={{ color: "#886600" }}>⚠️ Hết lượt làm bài</span>
                : timeExpired
                  ? <span style={{ color: "#c00" }}>⏰ Đã hết giờ</span>
                  : <>Đã trả lời: <b style={{ color: answeredCount === questions.length ? "#060" : "#000" }}>{answeredCount}/{questions.length}</b></>
              }
            </p>
            <button
              onClick={handleSubmit}
              disabled={submitDisabled}
              onMouseEnter={submitDisabled ? undefined : btnHover}
              onMouseLeave={submitDisabled ? undefined : btnLeave}
              onMouseDown={submitDisabled ? undefined : btnDown}
              onMouseUp={submitDisabled ? undefined : btnUp}
              style={{
                border: "3px solid #000",
                background: submitDisabled ? "#ddd" : "#ffe500",
                boxShadow: submitDisabled ? "none" : "5px 5px 0 #000",
                padding: "12px 30px", fontWeight: 900, fontSize: 15,
                cursor: submitDisabled ? "not-allowed" : "pointer",
                fontFamily: FONT, color: submitDisabled ? "#888" : "#000",
                transition: "all 0.1s ease",
              }}>
              {submitting ? "Đang nộp..." : isOutOfAttempts ? "Đã hết lượt" : "Nộp bài"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════
  // VIEW: RESULT
  // ══════════════════════════════════════════════════════════
  if (view === "result") {
    const attempt = viewingAttemptIdx !== null && myAttempts.length > 0
      ? myAttempts[viewingAttemptIdx]
      : resultAttempt;

    if (!attempt) return (
      <div style={{ padding: 32, textAlign: "center" }}>
        <p>Không có dữ liệu kết quả.</p>
        <button
          onClick={() => setView("list")}
          onMouseEnter={btnHover}
          onMouseLeave={btnLeave}
          onMouseDown={btnDown}
          onMouseUp={btnUp}
          style={{
            border: "2px solid #000",
            background: "#fff",
            padding: "8px 14px",
            fontWeight: 800,
            cursor: "pointer",
            boxShadow: "4px 4px 0 #000",
            transition: "all 0.1s ease",
          }}
        >
          ← Quay lại
        </button>
      </div>
    );

    const pct = Math.round((attempt.score / attempt.total) * 100);
    const passed = pct >= 70;

    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
        <div style={{ borderBottom: "3px solid #000", background: passed ? "#b8ff9f" : "#ffe500", padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <div>
            <p style={{ margin: 0, fontSize: 11, fontWeight: 900, textTransform: "uppercase", letterSpacing: 1.2, color: "#444" }}>Kết quả · {activeQuiz?.title}</p>
            {myAttempts.length > 1 && <p style={{ margin: "2px 0 0", fontSize: 11, fontWeight: 700, color: "#555" }}>Lần {attempt.attemptNumber} / {myAttempts.length}</p>}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {activeQuiz?.isOpen && !activeQuiz?.outOfAttempts && (
              <button
                onClick={() => openQuiz(activeQuiz)}
                onMouseEnter={btnHover}
                onMouseLeave={btnLeave}
                onMouseDown={btnDown}
                onMouseUp={btnUp}
                style={{
                  border: "2px solid #000",
                  background: "#ffe500",
                  padding: "5px 12px",
                  fontWeight: 800,
                  cursor: "pointer",
                  fontSize: 12,
                  fontFamily: FONT,
                  boxShadow: "4px 4px 0 #000",
                  transition: "all 0.1s ease",
                }}
              >
                Làm lại
              </button>
            )}
            <button
              onClick={() => { setView("list"); setResultAttempt(null); setMyAttempts([]); }}
              onMouseEnter={btnHover}
              onMouseLeave={btnLeave}
              onMouseDown={btnDown}
              onMouseUp={btnUp}
              style={{
                border: "2px solid #000",
                background: "#fff",
                padding: "5px 10px",
                fontWeight: 800,
                cursor: "pointer",
                fontSize: 12,
                fontFamily: FONT,
                boxShadow: "4px 4px 0 #000",
                transition: "all 0.1s ease",
              }}
            >
              ← Danh sách
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: 16, background: "#fff" }}>
          {/* Score card */}
          <div style={{ border: "3px solid #000", background: passed ? "#b8ff9f" : "#ffe500", boxShadow: "6px 6px 0 #000", padding: 24, marginBottom: 16, textAlign: "center" }}>
            <p style={{ margin: 0, fontSize: 52, fontWeight: 900, lineHeight: 1 }}>{attempt.score}/{attempt.total}</p>
            <p style={{ margin: "10px 0 0", fontWeight: 900, fontSize: 18 }}>{pct}% · {passed ? "🎉 Đạt" : "📚 Chưa đạt"}</p>
            {attempt.timeTaken > 0 && (
              <p style={{ margin: "6px 0 0", fontSize: 13, fontWeight: 700, color: "#555" }}>
                <FontAwesomeIcon icon={faClock} style={{ marginRight: 4 }} />Thời gian: {fmtTime(attempt.timeTaken)}
              </p>
            )}
          </div>

          {/* Chuyển lần xem */}
          {myAttempts.length > 1 && (
            <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap" }}>
              {myAttempts.map((a, idx) => (
                <button key={a._id} onClick={() => setViewingAttemptIdx(idx)}
                  onMouseEnter={btnHover}
                  onMouseLeave={btnLeave}
                  onMouseDown={btnDown}
                  onMouseUp={btnUp}
                  style={{
                    border: `2px solid ${viewingAttemptIdx === idx ? "#000" : "#ccc"}`,
                    background: viewingAttemptIdx === idx ? "#ffe500" : "#fff",
                    padding: "4px 12px", fontWeight: 800, fontSize: 12, cursor: "pointer",
                    fontFamily: FONT, boxShadow: "4px 4px 0 #000", transition: "all 0.1s ease",
                  }}>
                  Lần {a.attemptNumber} — {a.score}/{a.total}
                </button>
              ))}
            </div>
          )}

          {/* Chi tiết từng câu */}
          {activeQuiz?.allowReview === false ? (
            <div style={{ border: "2px solid #886600", background: "#fffbe6", padding: "14px 16px", fontWeight: 700, fontSize: 14, color: "#886600", display: "flex", alignItems: "center", gap: 10 }}>
              🔒 Giảng viên đã tắt xem lại đáp án cho bài kiểm tra này.
            </div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {(resultQuestions.length ? resultQuestions : questions).map((q, qi) => {
                const res = attempt.results?.[qi];
                const isCorrect = res?.isCorrect;
                const isSkipped = res?.selected === -1 || res?.selected === undefined;
                return (
                  <div key={qi} style={{ border: `3px solid ${isCorrect ? "#060" : isSkipped ? "#888" : "#c00"}`, background: isCorrect ? "#f0fff4" : isSkipped ? "#fafafa" : "#fff0f0", padding: 12 }}>
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 8 }}>
                      {isSkipped
                        ? <span style={{ fontSize: 18, flexShrink: 0, marginTop: 2 }}>—</span>
                        : <FontAwesomeIcon icon={isCorrect ? faCircleCheck : faCircleXmark} style={{ color: isCorrect ? "#060" : "#c00", fontSize: 18, flexShrink: 0, marginTop: 2 }} />
                      }
                      <p style={{ margin: 0, fontWeight: 800, fontSize: 13, lineHeight: 1.5 }}>
                        <span style={{ fontWeight: 900, color: "#555" }}>Câu {qi + 1}: </span>{q.question}
                      </p>
                    </div>
                    <div style={{ display: "grid", gap: 5, paddingLeft: 26 }}>
                      {q.options.map((opt, oi) => {
                        const isUserAns = res?.selected === oi;
                        const isCorrectAns = res?.correct === oi || q.answer === oi;
                        let bg = "#fff", border = "1.5px solid #ccc", fw = 600;
                        if (isCorrectAns) { bg = "#b8ff9f"; border = "2px solid #060"; fw = 800; }
                        else if (isUserAns && !isCorrectAns) { bg = "#ffd5d5"; border = "2px solid #c00"; fw = 800; }
                        return (
                          <div key={oi} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", background: bg, border, fontWeight: fw, fontSize: 12 }}>
                            <span style={{ fontWeight: 900, color: "#555", flexShrink: 0 }}>{["A", "B", "C", "D"][oi]}.</span>
                            {opt}
                            {isCorrectAns && <FontAwesomeIcon icon={faCircleCheck} style={{ color: "#060", marginLeft: "auto" }} />}
                            {isUserAns && !isCorrectAns && <FontAwesomeIcon icon={faCircleXmark} style={{ color: "#c00", marginLeft: "auto" }} />}
                          </div>
                        );
                      })}
                    </div>
                    {res?.explanation && !isSkipped && (
                      <p style={{ margin: "8px 0 0 26px", fontSize: 12, fontWeight: 600, color: "#444", borderLeft: "3px solid #888", paddingLeft: 10, lineHeight: 1.5 }}>
                        💡 {res.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
};

export default StudentQuizPanel;