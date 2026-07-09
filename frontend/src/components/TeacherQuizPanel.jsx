// components/TeacherQuizPanel.jsx
// Quiz panel cho giảng viên — dùng trong TeacherChat.jsx
// Gắn vào: import TeacherQuizPanel from "./TeacherQuizPanel";
//          <TeacherQuizPanel classId={classId} />
//
// Tích hợp:
//  FIX #4 — chặn sửa câu hỏi khi có SV đang làm, badge "🟢 X đang làm"
//           (server trả 409 + canEditMetaOnly, hỏi GV muốn lưu metadata thôi không)

import { useEffect, useState, useCallback } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faListCheck, faRotateRight, faWandMagicSparkles, faPenToSquare,
  faChartBar, faEye, faEyeSlash, faTrash, faPlus, faCheck,
  faXmark, faSpinner, faCaretDown, faCaretUp,
} from "@fortawesome/free-solid-svg-icons";

const FONT = "'Bricolage Grotesque', system-ui, Arial, sans-serif";
const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const authH = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

const DIFFICULTY_LABEL = { easy: "Dễ", medium: "Trung bình", hard: "Khó" };
const DIFFICULTY_COLOR = { easy: "#b8ff9f", medium: "#ffe500", hard: "#ffb4b4" };

const fmtTimeLimit = (s) => {
  if (!s) return "Không giới hạn";
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)} phút${s % 60 ? ` ${s % 60}s` : ""}`;
};
const toDatetimeLocal = (d) => {
  if (!d) return "";
  const dt = new Date(d);
  dt.setMinutes(dt.getMinutes() - dt.getTimezoneOffset());
  return dt.toISOString().slice(0, 16);
};
const fmtTimeStat = (s) => s > 0 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "—";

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

const inputStyle = { width: "100%", border: "2px solid #000", padding: "8px 10px", fontFamily: FONT, fontWeight: 600, fontSize: 13, outline: "none", boxSizing: "border-box" };
const labelStyle = { display: "block", fontSize: 10, fontWeight: 900, letterSpacing: 1.4, textTransform: "uppercase", color: "#555", marginBottom: 4, fontFamily: FONT };

// ─────────────────────────────────────────────────────────────
// QuizSettingsFields — dùng chung cho cả tạo thủ công và AI
// ─────────────────────────────────────────────────────────────
const QuizSettingsFields = ({ timeLimit, setTimeLimit, maxAttempts, setMaxAttempts, scoreMode, setScoreMode, openAt, setOpenAt, closeAt, setCloseAt, allowReview, setAllowReview }) => (
  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
    <div>
      <label style={labelStyle}>Thời gian làm bài (giây, 0 = không giới hạn)</label>
      <input type="number" min="0" step="30" value={timeLimit} onChange={e => setTimeLimit(Number(e.target.value))} style={inputStyle} />
      {timeLimit > 0 && <p style={{ margin: "4px 0 0", fontSize: 11, color: "#666", fontWeight: 600 }}>{Math.floor(timeLimit / 60)} phút {timeLimit % 60} giây</p>}
    </div>
    <div>
      <label style={labelStyle}>Số lần được làm (0 = không giới hạn)</label>
      <input type="number" min="0" value={maxAttempts} onChange={e => setMaxAttempts(Number(e.target.value))} style={inputStyle} />
    </div>
    <div>
      <label style={labelStyle}>Điểm ghi nhận</label>
      <select value={scoreMode} onChange={e => setScoreMode(e.target.value)} style={{ ...inputStyle, width: "auto", minWidth: "100%" }}>
        <option value="highest">Điểm cao nhất</option>
        <option value="latest">Lần làm cuối</option>
        <option value="average">Trung bình các lần</option>
      </select>
    </div>
    <div />
    <div>
      <label style={labelStyle}>Mở từ (tuỳ chọn)</label>
      <input type="datetime-local" value={openAt} onChange={e => setOpenAt(e.target.value)} style={inputStyle} />
    </div>
    <div>
      <label style={labelStyle}>Đóng lúc (tuỳ chọn)</label>
      <input type="datetime-local" value={closeAt} min={openAt || undefined} onChange={e => setCloseAt(e.target.value)} style={inputStyle} />
      {openAt && closeAt && new Date(closeAt) <= new Date(openAt) && (
        <p style={{ margin: "4px 0 0", fontSize: 11, color: "#c00", fontWeight: 700 }}>⚠️ Thời gian đóng phải sau thời gian mở.</p>
      )}
    </div>
    <div style={{ gridColumn: "1/-1" }}>
      <label style={{ ...labelStyle, display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
        <input type="checkbox" checked={allowReview} onChange={e => setAllowReview(e.target.checked)} style={{ width: 18, height: 18, cursor: "pointer", accentColor: "#000" }} />
        <span>Cho phép sinh viên xem lại đáp án sau khi nộp bài</span>
      </label>
      {!allowReview && <p style={{ margin: "4px 0 0", fontSize: 11, color: "#886600", fontWeight: 600 }}>⚠️ Sinh viên chỉ thấy điểm số, không thấy đáp án.</p>}
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────
// QuizStatsPanel
// ─────────────────────────────────────────────────────────────
const QuizStatsPanel = ({ quiz, onBack }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    fetch(`${API}/quizzes/${quiz._id}/attempts`, { headers: authH() })
      .then(r => r.json()).then(setData).catch(() => { }).finally(() => setLoading(false));
  }, [quiz._id]);

  const pct = (s, t) => t > 0 ? Math.round((s / t) * 100) : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <div style={{ borderBottom: "3px solid #000", background: "#9ef0ff", padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div>
          <p style={{ margin: 0, fontSize: 11, fontWeight: 900, letterSpacing: 1.2, textTransform: "uppercase", color: "#444" }}>Thống kê kết quả</p>
          <h2 style={{ margin: "2px 0 0", fontSize: 17, fontWeight: 900 }}>{quiz.title}</h2>
        </div>
        <button
          onClick={onBack}
          onMouseEnter={btnHover}
          onMouseLeave={btnLeave}
          onMouseDown={btnDown}
          onMouseUp={btnUp}
          style={{
            border: "2px solid #000",
            background: "#fff",
            padding: "6px 12px",
            fontWeight: 800,
            cursor: "pointer",
            fontSize: 12,
            fontFamily: FONT,
            boxShadow: "4px 4px 0 #000",
            transition: "all 0.1s ease",
          }}
        >
          ← Quay lại
        </button>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: 16, background: "#fff" }}>
        {loading ? <p style={{ textAlign: "center", fontWeight: 700, color: "#888" }}>Đang tải...</p>
          : !data ? <p style={{ textAlign: "center", fontWeight: 700, color: "#888" }}>Lỗi tải dữ liệu.</p>
            : (
              <>
                {/* FIX #4: hiển thị SV đang làm */}
                {data.activeStudents > 0 && (
                  <div style={{ border: "2px solid #006600", background: "#f0fff4", padding: "8px 12px", marginBottom: 14, fontSize: 13, fontWeight: 700, color: "#004400", display: "flex", alignItems: "center", gap: 8 }}>
                    🟢 Hiện có {data.activeStudents} sinh viên đang làm bài
                  </div>
                )}
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
                  {[
                    { label: "Sinh viên tham gia", value: data.stats?.uniqueStudents ?? 0, color: "#ffe500" },
                    { label: "Đạt (≥70%)", value: data.stats?.passCount ?? 0, color: "#b8ff9f" },
                    { label: "Điểm TB", value: `${data.stats?.avgScorePercent ?? 0}%`, color: "#9ef0ff" },
                    { label: "Tổng lượt nộp", value: data.stats?.completedAttempts ?? 0, color: "#fff" },
                  ].map(s => (
                    <div key={s.label} style={{ flex: 1, minWidth: 100, border: "3px solid #000", background: s.color, boxShadow: "4px 4px 0 #000", padding: "10px 14px" }}>
                      <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1.4, textTransform: "uppercase", color: "#555" }}>{s.label}</p>
                      <p style={{ margin: "6px 0 0", fontSize: 24, fontWeight: 900 }}>{s.value}</p>
                    </div>
                  ))}
                </div>

                {data.stats?.questionStats?.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <p style={{ margin: "0 0 8px", fontSize: 11, fontWeight: 900, letterSpacing: 1.4, textTransform: "uppercase", color: "#555" }}>Câu hỏi hay sai nhất</p>
                    <div style={{ display: "grid", gap: 6 }}>
                      {data.stats.questionStats.slice(0, 3).map(q => (
                        <div key={q.idx} style={{ border: "2px solid #000", padding: "8px 12px", background: q.correctRate < 50 ? "#fff0f0" : "#faf7f2", display: "flex", alignItems: "center", gap: 10 }}>
                          <span style={{ border: "2px solid #000", background: "#000", color: "#ffe500", padding: "1px 7px", fontSize: 11, fontWeight: 900, flexShrink: 0 }}>Câu {q.idx + 1}</span>
                          <p style={{ margin: 0, flex: 1, fontSize: 13, fontWeight: 700, color: "#333" }}>{q.question}</p>
                          <span style={{ border: "2px solid #000", background: q.correctRate < 50 ? "#ffb4b4" : "#b8ff9f", padding: "2px 8px", fontSize: 12, fontWeight: 900, flexShrink: 0 }}>{q.correctRate}% đúng</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!data.students?.length
                  ? <p style={{ textAlign: "center", fontWeight: 700, color: "#aaa", padding: 24 }}>Chưa có sinh viên nào nộp bài.</p>
                  : (
                    <div style={{ border: "3px solid #000", overflow: "hidden" }}>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto auto auto", background: "#000", color: "#ffe500", padding: "8px 14px", fontWeight: 900, fontSize: 11, textTransform: "uppercase", letterSpacing: 1, gap: 8 }}>
                        <span>Sinh viên</span>
                        <span style={{ textAlign: "center", minWidth: 40 }}>Lần</span>
                        <span style={{ textAlign: "center", minWidth: 70 }}>Tốt nhất</span>
                        <span style={{ textAlign: "right", minWidth: 50 }}>%</span>
                        <span style={{ width: 20 }} />
                      </div>
                      {data.students.map((s, i) => (
                        <div key={s.email}>
                          <div onClick={() => setExpanded(expanded === s.email ? null : s.email)}
                            style={{ display: "grid", gridTemplateColumns: "1fr auto auto auto auto", padding: "10px 14px", borderTop: i === 0 ? "none" : "2px solid #eee", alignItems: "center", background: i % 2 === 0 ? "#fff" : "#faf7f2", cursor: "pointer", gap: 8 }}>
                            <div>
                              <p style={{ margin: 0, fontWeight: 800, fontSize: 13 }}>{s.studentName}</p>
                              <p style={{ margin: "2px 0 0", fontSize: 11, color: "#777", fontWeight: 600 }}>{s.email}</p>
                            </div>
                            <span style={{ textAlign: "center", minWidth: 40, fontWeight: 800 }}>{s.totalAttempts}</span>
                            <span style={{ textAlign: "center", minWidth: 70, fontWeight: 900, fontSize: 14 }}>{s.bestScore}/{s.total}</span>
                            <div style={{ textAlign: "right", minWidth: 50 }}>
                              <span style={{ display: "inline-block", border: "2px solid #000", background: pct(s.bestScore, s.total) >= 70 ? "#b8ff9f" : "#ffe500", padding: "2px 7px", fontSize: 12, fontWeight: 900 }}>
                                {pct(s.bestScore, s.total)}%
                              </span>
                            </div>
                            <FontAwesomeIcon icon={expanded === s.email ? faCaretUp : faCaretDown} style={{ width: 20 }} />
                          </div>
                          {expanded === s.email && (
                            <div style={{ background: "#f8f8f8", borderTop: "1px solid #eee", padding: "8px 14px 8px 24px" }}>
                              {s.attempts.map(a => (
                                <div key={a._id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "4px 0", fontSize: 12, fontWeight: 600, color: a.status === "abandoned" ? "#c00" : "#333" }}>
                                  <span>Lần {a.attemptNumber}</span>
                                  <span>{a.score}/{a.total} ({pct(a.score, a.total)}%)</span>
                                  <span>{fmtTimeStat(a.timeTaken)}</span>
                                  {a.status === "abandoned" && <span style={{ color: "#c00", fontWeight: 800 }}>[Bỏ thi]</span>}
                                  <span style={{ color: "#aaa", marginLeft: "auto" }}>{new Date(a.createdAt).toLocaleString("vi-VN")}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
              </>
            )}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────
// ManualQuizEditor
// ─────────────────────────────────────────────────────────────
const EMPTY_Q = () => ({ question: "", options: ["", "", "", ""], answer: 0, explanation: "" });

const ManualQuizEditor = ({ classId, existingQuizId, onSaved, onCancel }) => {
  const [loading, setLoading] = useState(!!existingQuizId);
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("medium");
  const [timeLimit, setTimeLimit] = useState(0);
  const [maxAttempts, setMaxAttempts] = useState(1);
  const [scoreMode, setScoreMode] = useState("highest");
  const [openAt, setOpenAt] = useState("");
  const [closeAt, setCloseAt] = useState("");
  const [allowReview, setAllowReview] = useState(true);
  const [questions, setQuestions] = useState([EMPTY_Q()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!existingQuizId) return;
    fetch(`${API}/quizzes/${existingQuizId}`, { headers: authH() })
      .then(r => r.json())
      .then(data => {
        if (!data.quiz) throw new Error("Không tải được quiz.");
        const q = data.quiz;
        setTitle(q.title || "");
        setTopic(q.topic || "");
        setDifficulty(q.difficulty || "medium");
        setTimeLimit(q.timeLimit || 0);
        setMaxAttempts(q.maxAttempts ?? 1);
        setScoreMode(q.scoreMode || "highest");
        setOpenAt(q.openAt ? toDatetimeLocal(q.openAt) : "");
        setCloseAt(q.closeAt ? toDatetimeLocal(q.closeAt) : "");
        setAllowReview(q.allowReview !== false);
        setQuestions((q.questions || []).map(qs => ({
          question: qs.question || "",
          options: Array.isArray(qs.options) && qs.options.length === 4 ? qs.options : ["", "", "", ""],
          answer: typeof qs.answer === "number" ? qs.answer : 0,
          explanation: qs.explanation || "",
        })));
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [existingQuizId]);

  const setQ = (qi, field, val) => setQuestions(prev => prev.map((q, i) => i !== qi ? q : { ...q, [field]: val }));
  const setOpt = (qi, oi, val) => setQuestions(prev => prev.map((q, i) => i !== qi ? q : { ...q, options: q.options.map((o, j) => j !== oi ? o : val) }));
  const addQ = () => setQuestions(prev => [...prev, EMPTY_Q()]);
  const removeQ = (qi) => setQuestions(prev => prev.filter((_, i) => i !== qi));

  const handleSave = async () => {
    if (!title.trim()) { setError("Tên quiz không được để trống."); return; }
    if (!questions.length) { setError("Cần ít nhất 1 câu hỏi."); return; }
    for (let i = 0; i < questions.length; i++) {
      if (!questions[i].question.trim()) { setError(`Câu ${i + 1}: Chưa nhập nội dung.`); return; }
      if (questions[i].options.some(o => !o.trim())) { setError(`Câu ${i + 1}: Lựa chọn không được để trống.`); return; }
    }
    setSaving(true); setError("");
    try {
      const url = existingQuizId ? `${API}/quizzes/${existingQuizId}` : `${API}/classes/${classId}/quizzes`;
      const method = existingQuizId ? "PUT" : "POST";
      const r = await fetch(url, {
        method,
        headers: { ...authH(), "Content-Type": "application/json" },
        body: JSON.stringify({
          title, topic, difficulty, questions, sourceType: "manual",
          timeLimit: Number(timeLimit) || 0,
          maxAttempts: Number(maxAttempts) >= 0 ? Number(maxAttempts) : 1,
          scoreMode,
          openAt: openAt ? new Date(openAt).toISOString() : null,
          closeAt: closeAt ? new Date(closeAt).toISOString() : null,
          allowReview,
        }),
      });
      const data = await r.json();

      // FIX #4: có SV đang làm → hỏi lưu metadata thôi
      if (r.status === 409 && data.canEditMetaOnly) {
        const yes = window.confirm(
          `⚠️ ${data.message}\n\nBạn có muốn lưu thay đổi khác (tên, thời gian, số lần...) mà KHÔNG sửa câu hỏi không?`
        );
        if (!yes) { setSaving(false); return; }
        const r2 = await fetch(url, {
          method,
          headers: { ...authH(), "Content-Type": "application/json" },
          body: JSON.stringify({
            title, topic, difficulty, sourceType: "manual",
            timeLimit: Number(timeLimit) || 0,
            maxAttempts: Number(maxAttempts) >= 0 ? Number(maxAttempts) : 1,
            scoreMode,
            openAt: openAt ? new Date(openAt).toISOString() : null,
            closeAt: closeAt ? new Date(closeAt).toISOString() : null,
            allowReview,
          }),
        });
        const d2 = await r2.json();
        if (!r2.ok) throw new Error(d2.message || "Lỗi lưu quiz.");
        onSaved(d2.quiz, !!existingQuizId);
        return;
      }

      if (!r.ok) throw new Error(data.message || "Lỗi lưu quiz.");
      onSaved(data.quiz, !!existingQuizId);
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <div style={{ borderBottom: "3px solid #000", background: "#ffe500", padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 900, textTransform: "uppercase" }}>{existingQuizId ? "Chỉnh sửa quiz" : "Tạo quiz thủ công"}</h2>
        <button
          onClick={onCancel}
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
          Hủy
        </button>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: 16, background: "#fff" }}>
        {loading ? <p style={{ textAlign: "center", fontWeight: 700, color: "#888" }}>Đang tải quiz...</p> : (
          <>
            {error && <div style={{ border: "2px solid #c00", background: "#fff0f0", padding: "8px 12px", marginBottom: 14, fontSize: 13, fontWeight: 700, color: "#900" }}>⚠️ {error}</div>}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
              <div style={{ gridColumn: "1/-1" }}>
                <label style={labelStyle}>Tên quiz *</label>
                <input value={title} onChange={e => setTitle(e.target.value)} placeholder="VD: Kiểm tra chương 2" style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Chủ đề (tuỳ chọn)</label>
                <input value={topic} onChange={e => setTopic(e.target.value)} placeholder="VD: Vòng lặp, OOP..." style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Độ khó</label>
                <select value={difficulty} onChange={e => setDifficulty(e.target.value)} style={{ ...inputStyle, width: "auto", minWidth: "100%" }}>
                  <option value="easy">Dễ</option><option value="medium">Trung bình</option><option value="hard">Khó</option>
                </select>
              </div>
            </div>
            <QuizSettingsFields
              timeLimit={timeLimit} setTimeLimit={setTimeLimit}
              maxAttempts={maxAttempts} setMaxAttempts={setMaxAttempts}
              scoreMode={scoreMode} setScoreMode={setScoreMode}
              openAt={openAt} setOpenAt={setOpenAt}
              closeAt={closeAt} setCloseAt={setCloseAt}
              allowReview={allowReview} setAllowReview={setAllowReview}
            />
            <p style={{ margin: "4px 0 10px", fontSize: 11, fontWeight: 900, letterSpacing: 1.4, textTransform: "uppercase", color: "#555" }}>Câu hỏi ({questions.length})</p>
            <div style={{ display: "grid", gap: 14 }}>
              {questions.map((q, qi) => (
                <div key={qi} style={{ border: "3px solid #000", padding: 14, background: "#faf7f2" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                    <span style={{ background: "#000", color: "#ffe500", padding: "2px 10px", fontSize: 12, fontWeight: 900 }}>Câu {qi + 1}</span>
                    {questions.length > 1 && (
                      <button
                        onClick={() => removeQ(qi)}
                        onMouseEnter={btnHover}
                        onMouseLeave={btnLeave}
                        onMouseDown={btnDown}
                        onMouseUp={btnUp}
                        style={{
                          border: "2px solid #c00",
                          background: "#fff0f0",
                          color: "#900",
                          padding: "3px 8px",
                          fontWeight: 900,
                          cursor: "pointer",
                          fontSize: 12,
                          boxShadow: "4px 4px 0 #000",
                          transition: "all 0.1s ease",
                        }}
                      >
                        <FontAwesomeIcon icon={faXmark} />
                      </button>
                    )}
                  </div>
                  <div style={{ marginBottom: 10 }}>
                    <label style={labelStyle}>Nội dung câu hỏi *</label>
                    <textarea value={q.question} onChange={e => setQ(qi, "question", e.target.value)} rows={2} style={{ ...inputStyle, resize: "vertical" }} placeholder="Nhập câu hỏi..." />
                  </div>
                  <div style={{ display: "grid", gap: 7, marginBottom: 10 }}>
                    {q.options.map((opt, oi) => (
                      <div key={oi} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <button
                          onClick={() => setQ(qi, "answer", oi)}
                          onMouseEnter={btnHover}
                          onMouseLeave={btnLeave}
                          onMouseDown={btnDown}
                          onMouseUp={btnUp}
                          style={{
                            width: 28,
                            height: 28,
                            border: "2px solid #000",
                            background: q.answer === oi ? "#b8ff9f" : "#fff",
                            fontWeight: 900,
                            fontSize: 12,
                            cursor: "pointer",
                            flexShrink: 0,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            boxShadow: "4px 4px 0 #000",
                            transition: "all 0.1s ease",
                          }}
                        >
                          {q.answer === oi ? <FontAwesomeIcon icon={faCheck} /> : ["A", "B", "C", "D"][oi]}
                        </button>
                        <input value={opt} onChange={e => setOpt(qi, oi, e.target.value)} placeholder={`Lựa chọn ${["A", "B", "C", "D"][oi]}`}
                          style={{ ...inputStyle, flex: 1, border: q.answer === oi ? "2px solid #060" : "2px solid #000", background: q.answer === oi ? "#f0fff4" : "#fff" }} />
                      </div>
                    ))}
                  </div>
                  <div>
                    <label style={labelStyle}>Giải thích (tuỳ chọn)</label>
                    <input value={q.explanation} onChange={e => setQ(qi, "explanation", e.target.value)} placeholder="Giải thích tại sao đây là đáp án đúng..." style={inputStyle} />
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={addQ}
              onMouseEnter={btnHover}
              onMouseLeave={btnLeave}
              onMouseDown={btnDown}
              onMouseUp={btnUp}
              style={{
                marginTop: 12,
                border: "2px dashed #000",
                background: "#fff",
                padding: "10px 20px",
                fontWeight: 800,
                cursor: "pointer",
                width: "100%",
                fontFamily: FONT,
                boxShadow: "4px 4px 0 #000",
                transition: "all 0.1s ease",
              }}
            >
              <FontAwesomeIcon icon={faPlus} style={{ marginRight: 6 }} />Thêm câu hỏi
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              onMouseEnter={saving ? undefined : btnHover}
              onMouseLeave={saving ? undefined : btnLeave}
              onMouseDown={saving ? undefined : btnDown}
              onMouseUp={saving ? undefined : btnUp}
              style={{
                marginTop: 14,
                border: "3px solid #000",
                background: saving ? "#eee" : "#ffe500",
                boxShadow: saving ? "none" : "5px 5px 0 #000",
                padding: "12px 28px",
                fontWeight: 900,
                fontSize: 15,
                cursor: saving ? "not-allowed" : "pointer",
                fontFamily: FONT,
                width: "100%",
                transition: "all 0.1s ease",
              }}>
              {saving ? <><FontAwesomeIcon icon={faSpinner} spin /> Đang lưu...</> : <><FontAwesomeIcon icon={faCheck} style={{ marginRight: 6 }} />{existingQuizId ? "Lưu thay đổi" : "Tạo quiz"}</>}
            </button>
          </>
        )}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────
// TeacherQuizPanel — main export
// ─────────────────────────────────────────────────────────────
const TeacherQuizPanel = ({ classId }) => {
  const [subView, setSubView] = useState("list");
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [focusedQuizId, setFocusedQuizId] = useState(null);
  const [focusedQuizMeta, setFocusedQuizMeta] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [classStats, setClassStats] = useState(null);
  // FIX #4: số SV đang làm per quiz
  const [activeStudentsMap, setActiveStudentsMap] = useState({});

  // Generate form
  const [showGenForm, setShowGenForm] = useState(false);
  const [genTitle, setGenTitle] = useState("");
  const [genTopic, setGenTopic] = useState("");
  const [genNum, setGenNum] = useState(5);
  const [genDiff, setGenDiff] = useState("medium");
  const [genModel, setGenModel] = useState("gemini-3-flash-preview");
  const [genTimeLimit, setGenTimeLimit] = useState(0);
  const [genMaxAttempts, setGenMaxAttempts] = useState(1);
  const [genScoreMode, setGenScoreMode] = useState("highest");
  const [genOpenAt, setGenOpenAt] = useState("");
  const [genCloseAt, setGenCloseAt] = useState("");
  const [genAllowReview, setGenAllowReview] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState("");

  const fetchQuizzes = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    try {
      const r = await fetch(`${API}/classes/${classId}/quizzes`, { headers: authH() });
      if (r.ok) { const d = await r.json(); setQuizzes(d.quizzes || []); }
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [classId]);

  const fetchClassStats = useCallback(async () => {
    if (!classId) return;
    try {
      const r = await fetch(`${API}/classes/${classId}/quiz-stats`, { headers: authH() });
      if (r.ok) { const d = await r.json(); setClassStats(d); }
    } catch { /* ignore */ }
  }, [classId]);

  // FIX #4: poll activeStudents mỗi 15s
  const fetchActiveStudents = useCallback(async (quizList) => {
    if (!quizList?.length) return;
    const published = quizList.filter(q => q.isPublished);
    if (!published.length) return;
    const results = await Promise.allSettled(
      published.map(q =>
        fetch(`${API}/quizzes/${q._id}/attempts`, { headers: authH() })
          .then(r => r.ok ? r.json() : null)
          .then(d => d ? { id: q._id, count: d.activeStudents || 0 } : null)
      )
    );
    const map = {};
    for (const r of results) {
      if (r.status === "fulfilled" && r.value) map[r.value.id] = r.value.count;
    }
    setActiveStudentsMap(map);
  }, []);

  useEffect(() => { fetchQuizzes(); fetchClassStats(); }, [fetchQuizzes, fetchClassStats]);

  useEffect(() => {
    if (subView !== "list" || !quizzes.length) return;
    fetchActiveStudents(quizzes);
    const id = setInterval(() => fetchActiveStudents(quizzes), 15000);
    return () => clearInterval(id);
  }, [subView, quizzes, fetchActiveStudents]);

  const handleGenerate = async () => {
    if (genOpenAt && genCloseAt && new Date(genCloseAt) <= new Date(genOpenAt)) {
      setGenError("Thời gian đóng phải sau thời gian mở."); return;
    }
    setGenerating(true); setGenError("");
    try {
      const r = await fetch(`${API}/classes/${classId}/quizzes/generate`, {
        method: "POST",
        headers: { ...authH(), "Content-Type": "application/json" },
        body: JSON.stringify({
          title: genTitle, topic: genTopic, numQuestions: genNum, difficulty: genDiff, modelName: genModel,
          timeLimit: Number(genTimeLimit) || 0, maxAttempts: Number(genMaxAttempts) >= 0 ? Number(genMaxAttempts) : 1,
          scoreMode: genScoreMode,
          openAt: genOpenAt ? new Date(genOpenAt).toISOString() : null,
          closeAt: genCloseAt ? new Date(genCloseAt).toISOString() : null,
          allowReview: genAllowReview,
        }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.message || "Lỗi sinh câu hỏi.");
      const q = data.quiz;
      setQuizzes(prev => [{ _id: q._id, title: q.title, topic: q.topic, difficulty: q.difficulty, sourceType: "ai", isPublished: q.isPublished, questionCount: q.questions?.length || 0, timeLimit: q.timeLimit, maxAttempts: q.maxAttempts, scoreMode: q.scoreMode, openAt: q.openAt, closeAt: q.closeAt, allowReview: q.allowReview, createdAt: q.createdAt, attemptCount: 0 }, ...prev]);
      setGenTitle(""); setGenTopic(""); setShowGenForm(false);
    } catch (e) { setGenError(e.message); }
    finally { setGenerating(false); }
  };

  const handleTogglePublish = async (quiz) => {
    setTogglingId(quiz._id);
    try {
      const r = await fetch(`${API}/quizzes/${quiz._id}/publish`, { method: "PATCH", headers: { ...authH(), "Content-Type": "application/json" }, body: JSON.stringify({ isPublished: !quiz.isPublished }) });
      if (r.ok) setQuizzes(prev => prev.map(q => q._id === quiz._id ? { ...q, isPublished: !quiz.isPublished } : q));
    } catch { /* ignore */ }
    finally { setTogglingId(null); }
  };

  const handleDelete = async (quiz) => {
    if (!window.confirm(`Xoá quiz "${quiz.title}"?\nTất cả kết quả sinh viên cũng sẽ bị xoá.`)) return;
    setDeletingId(quiz._id);
    try {
      await fetch(`${API}/quizzes/${quiz._id}`, { method: "DELETE", headers: authH() });
      setQuizzes(prev => prev.filter(q => q._id !== quiz._id));
      fetchClassStats();
    } catch { /* ignore */ }
    finally { setDeletingId(null); }
  };

  const handleSavedManual = (quiz, isEdit) => {
    if (isEdit) {
      setQuizzes(prev => prev.map(q => q._id === quiz._id ? { ...q, title: quiz.title, topic: quiz.topic, difficulty: quiz.difficulty, timeLimit: quiz.timeLimit, maxAttempts: quiz.maxAttempts, scoreMode: quiz.scoreMode, openAt: quiz.openAt, closeAt: quiz.closeAt, questionCount: quiz.questions?.length ?? q.questionCount } : q));
    } else {
      setQuizzes(prev => [{ _id: quiz._id, title: quiz.title, topic: quiz.topic, difficulty: quiz.difficulty, sourceType: "manual", isPublished: quiz.isPublished, questionCount: quiz.questions?.length || 0, timeLimit: quiz.timeLimit, maxAttempts: quiz.maxAttempts, scoreMode: quiz.scoreMode, openAt: quiz.openAt, closeAt: quiz.closeAt, createdAt: quiz.createdAt, attemptCount: 0 }, ...prev]);
    }
    setFocusedQuizId(null); setFocusedQuizMeta(null); setSubView("list");
  };

  if (subView === "stats" && focusedQuizMeta) return <QuizStatsPanel quiz={focusedQuizMeta} onBack={() => { setFocusedQuizMeta(null); setSubView("list"); }} />;
  if (subView === "manual" || subView === "edit") return <ManualQuizEditor classId={classId} existingQuizId={subView === "edit" ? focusedQuizId : null} onSaved={handleSavedManual} onCancel={() => { setFocusedQuizId(null); setSubView("list"); }} />;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <style>{`@keyframes activePulse { 0%,100%{opacity:1} 50%{opacity:0.55} }`}</style>
      <div style={{ borderBottom: "3px solid #000", background: "#b8ff9f", padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900, textTransform: "uppercase" }}>
          <FontAwesomeIcon icon={faListCheck} style={{ marginRight: 8 }} />Quản lý bài kiểm tra
        </h2>
        <button
          onClick={() => { fetchQuizzes(); fetchClassStats(); }}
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
          title="Làm mới"
        >
          <FontAwesomeIcon icon={faRotateRight} />
        </button>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 14, background: "#fff", display: "flex", flexDirection: "column", gap: 14 }}>

        {/* Action buttons */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            onClick={() => setShowGenForm(p => !p)}
            onMouseEnter={btnHover}
            onMouseLeave={btnLeave}
            onMouseDown={btnDown}
            onMouseUp={btnUp}
            style={{
              border: "3px solid #000",
              background: showGenForm ? "#ffe500" : "#fff",
              boxShadow: "4px 4px 0 #000",
              padding: "10px 16px",
              fontWeight: 900,
              fontSize: 13,
              cursor: "pointer",
              fontFamily: FONT,
              display: "flex",
              alignItems: "center",
              gap: 7,
              transition: "all 0.1s ease",
            }}
          >
            <FontAwesomeIcon icon={faWandMagicSparkles} />Sinh đề bằng AI
          </button>
          <button
            onClick={() => { setFocusedQuizId(null); setSubView("manual"); }}
            onMouseEnter={btnHover}
            onMouseLeave={btnLeave}
            onMouseDown={btnDown}
            onMouseUp={btnUp}
            style={{
              border: "3px solid #000",
              background: "#fff",
              boxShadow: "4px 4px 0 #000",
              padding: "10px 16px",
              fontWeight: 900,
              fontSize: 13,
              cursor: "pointer",
              fontFamily: FONT,
              display: "flex",
              alignItems: "center",
              gap: 7,
              transition: "all 0.1s ease",
            }}
          >
            <FontAwesomeIcon icon={faPenToSquare} />Tạo thủ công
          </button>
        </div>

        {/* Generate form */}
        {showGenForm && (
          <div style={{ border: "3px solid #000", background: "#faf7f2", boxShadow: "4px 4px 0 #000", padding: 14 }}>
            <p style={{ margin: "0 0 12px", fontWeight: 900, fontSize: 13, textTransform: "uppercase", letterSpacing: 1.2 }}>
              <FontAwesomeIcon icon={faWandMagicSparkles} style={{ marginRight: 6 }} />Cấu hình sinh đề AI
            </p>
            {genError && <div style={{ border: "2px solid #c00", background: "#fff0f0", padding: "8px 12px", marginBottom: 12, fontSize: 13, fontWeight: 700, color: "#900" }}>⚠️ {genError}</div>}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
              <div style={{ gridColumn: "1/-1" }}>
                <label style={labelStyle}>Tên quiz (tuỳ chọn)</label>
                <input value={genTitle} onChange={e => setGenTitle(e.target.value)} placeholder="VD: Quiz Chương 3" style={inputStyle} />
              </div>
              <div style={{ gridColumn: "1/-1" }}>
                <label style={labelStyle}>Chủ đề / Chương</label>
                <input value={genTopic} onChange={e => setGenTopic(e.target.value)} placeholder="VD: Hàm và đệ quy..." style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Số câu</label>
                <select value={genNum} onChange={e => setGenNum(Number(e.target.value))} style={{ ...inputStyle, width: "auto", minWidth: "100%" }}>
                  {[3, 5, 7, 10].map(n => <option key={n} value={n}>{n} câu</option>)}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Độ khó</label>
                <select value={genDiff} onChange={e => setGenDiff(e.target.value)} style={{ ...inputStyle, width: "auto", minWidth: "100%" }}>
                  <option value="easy">Dễ</option><option value="medium">Trung bình</option><option value="hard">Khó</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Model AI</label>
                <select value={genModel} onChange={e => setGenModel(e.target.value)} style={{ ...inputStyle, width: "auto", minWidth: "100%" }}>
                  <option value="gemini-3-flash-preview">3 Flash (chất lượng cao)</option>
                  <option value="gemini-2.5-flash-lite">2.5 Flash Lite (nhanh)</option>
                </select>
              </div>
            </div>
            <QuizSettingsFields
              timeLimit={genTimeLimit} setTimeLimit={setGenTimeLimit}
              maxAttempts={genMaxAttempts} setMaxAttempts={setGenMaxAttempts}
              scoreMode={genScoreMode} setScoreMode={setGenScoreMode}
              openAt={genOpenAt} setOpenAt={setGenOpenAt}
              closeAt={genCloseAt} setCloseAt={setGenCloseAt}
              allowReview={genAllowReview} setAllowReview={setGenAllowReview}
            />
            <button
              onClick={handleGenerate}
              disabled={generating}
              onMouseEnter={generating ? undefined : btnHover}
              onMouseLeave={generating ? undefined : btnLeave}
              onMouseDown={generating ? undefined : btnDown}
              onMouseUp={generating ? undefined : btnUp}
              style={{
                border: "3px solid #000",
                background: generating ? "#eee" : "#ffe500",
                boxShadow: generating ? "none" : "4px 4px 0 #000",
                padding: "10px 24px",
                fontWeight: 900,
                fontSize: 14,
                cursor: generating ? "not-allowed" : "pointer",
                fontFamily: FONT,
                display: "flex",
                alignItems: "center",
                gap: 8,
                transition: "all 0.1s ease",
              }}
            >
              {generating ? <><FontAwesomeIcon icon={faSpinner} spin />Đang sinh câu hỏi...</> : <><FontAwesomeIcon icon={faWandMagicSparkles} />Sinh đề</>}
            </button>
          </div>
        )}

        {/* Tình hình lớp */}
        {classStats?.studentStats?.length > 0 && (
          <div style={{ border: "3px solid #000", background: "#faf7f2", padding: 12 }}>
            <p style={{ margin: "0 0 10px", fontSize: 11, fontWeight: 900, letterSpacing: 1.4, textTransform: "uppercase", color: "#555" }}>Tình hình lớp</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
              {[{ label: "Quiz đang mở", value: classStats.publishedQuizzes }, { label: "Tổng lượt làm", value: classStats.totalAttempts }, { label: "SV tham gia", value: classStats.studentStats.length }].map(s => (
                <div key={s.label} style={{ flex: 1, minWidth: 90, border: "2px solid #000", background: "#fff", padding: "8px 12px" }}>
                  <p style={{ margin: 0, fontSize: 10, fontWeight: 900, textTransform: "uppercase", letterSpacing: 1.2, color: "#666" }}>{s.label}</p>
                  <p style={{ margin: "4px 0 0", fontWeight: 900, fontSize: 22 }}>{s.value}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Danh sách quiz */}
        <div>
          <p style={{ margin: "0 0 8px", fontSize: 11, fontWeight: 900, letterSpacing: 1.4, textTransform: "uppercase", color: "#555" }}>Danh sách quiz ({quizzes.length})</p>
          {loading
            ? <p style={{ textAlign: "center", fontWeight: 700, color: "#888", padding: 24 }}>Đang tải...</p>
            : quizzes.length === 0
              ? <div style={{ border: "3px dashed #ccc", padding: 28, textAlign: "center" }}>
                <p style={{ fontSize: 30, margin: "0 0 10px" }}>📋</p>
                <p style={{ fontWeight: 700, color: "#aaa", fontSize: 14 }}>Chưa có quiz nào. Sinh đề hoặc tạo thủ công ở trên.</p>
              </div>
              : <div style={{ display: "grid", gap: 10 }}>
                {quizzes.map(quiz => {
                  const now = new Date();
                  const isOpen = !(quiz.openAt && now < new Date(quiz.openAt)) && !(quiz.closeAt && now > new Date(quiz.closeAt));
                  const activeCnt = activeStudentsMap[quiz._id] || 0;
                  return (
                    <div key={quiz._id} style={{ border: "3px solid #000", background: "#fff", boxShadow: "4px 4px 0 #000", padding: "12px 14px" }}>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap", marginBottom: 4 }}>
                            <p style={{ margin: 0, fontWeight: 900, fontSize: 14 }}>{quiz.title}</p>
                            <span style={{ border: "2px solid #000", background: DIFFICULTY_COLOR[quiz.difficulty] || "#eee", padding: "1px 8px", fontSize: 10, fontWeight: 900, textTransform: "uppercase" }}>{DIFFICULTY_LABEL[quiz.difficulty]}</span>
                            <span style={{ border: "2px solid #000", background: quiz.isPublished ? isOpen ? "#b8ff9f" : "#fff0f0" : "#eee", padding: "1px 8px", fontSize: 10, fontWeight: 900 }}>
                              {quiz.isPublished ? (isOpen ? "Đang mở" : "Đã đóng") : "Ẩn"}
                            </span>
                            <span style={{ border: "2px solid #000", background: quiz.sourceType === "ai" ? "#9ef0ff" : "#ffe500", padding: "1px 8px", fontSize: 10, fontWeight: 900 }}>{quiz.sourceType === "ai" ? "AI" : "Thủ công"}</span>
                            {/* FIX #4: badge SV đang làm */}
                            {activeCnt > 0 && (
                              <span style={{ border: "2px solid #006600", background: "#b8ff9f", color: "#004400", padding: "1px 8px", fontSize: 10, fontWeight: 900, animation: "activePulse 1.5s ease-in-out infinite" }}>
                                🟢 {activeCnt} đang làm
                              </span>
                            )}
                          </div>
                          <p style={{ margin: 0, fontSize: 11, color: "#666", fontWeight: 600 }}>
                            {quiz.questionCount} câu{quiz.topic ? ` · ${quiz.topic}` : ""}
                            {" · "}{fmtTimeLimit(quiz.timeLimit)}
                            {" · "}{quiz.maxAttempts === 0 ? "Không giới hạn lần" : `${quiz.maxAttempts} lần`}
                            {" · "}{quiz.allowReview === false ? "🔒 Ẩn đáp án" : "👁 Xem đáp án"}
                            {" · "}đã làm: <b>{quiz.attemptCount ?? 0}</b> SV
                            {quiz.avgScore ? ` · TB: ${Math.round(quiz.avgScore * 100)}%` : ""}
                          </p>
                          {(quiz.openAt || quiz.closeAt) && (
                            <p style={{ margin: "3px 0 0", fontSize: 11, color: "#888", fontWeight: 600 }}>
                              {quiz.openAt ? `Mở: ${new Date(quiz.openAt).toLocaleString("vi-VN")}` : ""}
                              {quiz.openAt && quiz.closeAt ? " · " : ""}
                              {quiz.closeAt ? `Đóng: ${new Date(quiz.closeAt).toLocaleString("vi-VN")}` : ""}
                            </p>
                          )}
                        </div>
                        <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                          <button
                            onClick={() => { setFocusedQuizMeta(quiz); setSubView("stats"); }}
                            title="Xem kết quả"
                            onMouseEnter={btnHover}
                            onMouseLeave={btnLeave}
                            onMouseDown={btnDown}
                            onMouseUp={btnUp}
                            style={{
                              border: "2px solid #000",
                              background: "#9ef0ff",
                              padding: "5px 10px",
                              fontWeight: 900,
                              cursor: "pointer",
                              fontSize: 12,
                              boxShadow: "4px 4px 0 #000",
                              transition: "all 0.1s ease",
                            }}
                          >
                            <FontAwesomeIcon icon={faChartBar} />
                          </button>
                          <button
                            onClick={() => { setFocusedQuizId(quiz._id); setSubView("edit"); }}
                            title="Chỉnh sửa"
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
                              fontSize: 12,
                              boxShadow: "4px 4px 0 #000",
                              transition: "all 0.1s ease",
                            }}
                          >
                            <FontAwesomeIcon icon={faPenToSquare} />
                          </button>
                          <button
                            onClick={() => handleTogglePublish(quiz)}
                            disabled={togglingId === quiz._id}
                            title={quiz.isPublished ? "Ẩn quiz" : "Mở quiz cho sinh viên"}
                            onMouseEnter={togglingId === quiz._id ? undefined : btnHover}
                            onMouseLeave={togglingId === quiz._id ? undefined : btnLeave}
                            onMouseDown={togglingId === quiz._id ? undefined : btnDown}
                            onMouseUp={togglingId === quiz._id ? undefined : btnUp}
                            style={{
                              border: "2px solid #000",
                              background: quiz.isPublished ? "#fff" : "#ffe500",
                              padding: "5px 10px",
                              fontWeight: 900,
                              cursor: togglingId === quiz._id ? "not-allowed" : "pointer",
                              fontSize: 12,
                              opacity: togglingId === quiz._id ? 0.6 : 1,
                              boxShadow: togglingId === quiz._id ? "none" : "4px 4px 0 #000",
                              transition: "all 0.1s ease",
                            }}
                          >
                            <FontAwesomeIcon icon={quiz.isPublished ? faEyeSlash : faEye} />
                          </button>
                          <button
                            onClick={() => handleDelete(quiz)}
                            disabled={deletingId === quiz._id}
                            title="Xoá quiz"
                            onMouseEnter={deletingId === quiz._id ? undefined : btnHover}
                            onMouseLeave={deletingId === quiz._id ? undefined : btnLeave}
                            onMouseDown={deletingId === quiz._id ? undefined : btnDown}
                            onMouseUp={deletingId === quiz._id ? undefined : btnUp}
                            style={{
                              border: "2px solid #c00",
                              background: "#fff0f0",
                              color: "#900",
                              padding: "5px 10px",
                              fontWeight: 900,
                              cursor: deletingId === quiz._id ? "not-allowed" : "pointer",
                              fontSize: 12,
                              opacity: deletingId === quiz._id ? 0.6 : 1,
                              boxShadow: deletingId === quiz._id ? "none" : "4px 4px 0 #000",
                              transition: "all 0.1s ease",
                            }}
                          >
                            <FontAwesomeIcon icon={faTrash} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
          }
        </div>
      </div>
    </div>
  );
};

export default TeacherQuizPanel;