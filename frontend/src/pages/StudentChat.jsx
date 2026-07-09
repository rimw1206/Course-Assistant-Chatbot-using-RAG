import React, { useEffect, useMemo, useState, useRef, useCallback, useInterval } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowLeft,
  faBars,
  faCaretDown,
  faCaretUp,
  faDownload,
  faPlus,
  faRotateRight,
  faComment,
  faListCheck,
  faFile,
  faFilter,
} from "@fortawesome/free-solid-svg-icons";
import useUser from "../utils/useUser";
import CitationText, { NeoBrutalCodeBlock } from "../components/CitationText";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import StudentQuizPanel from "../components/StudentQuizPanel";

import {
  FONT,
  API,
  LOADING_HINTS,
  LOADING_WAVE_COLORS,
  MOBILE_SIDEBAR_WIDTH,
} from "../utils/chatConstants";
import { authH, fixDisplayFilename, fmtSize, downloadDocument } from "../utils/chatUtils";
import { nb } from "../utils/nbHandlers";
import { useChatSessions } from "../utils/useChatSessions";
import { useSessionMenu } from "../utils/useSessionMenu";
import {
  RenameDialog,
  DeleteDialog,
  SessionContextMenu,
  SessionList,
  ChatLoadingIndicator,
} from "../components/ChatShared";

// ─── Constants ────────────────────────────────────────────────────────────────

const MODELS = [
  { value: "gemini-3-flash-preview", label: "3.1 Flash", hint: "Chuyên Gia" },
  { value: "gemini-2.5-flash-lite", label: "2.5 Flash Lite", hint: "Ổn Định" },
];

// ─── Main Component ────────────────────────────────────────────────────────────

const StudentChat = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useUser();

  const classId = searchParams.get("subjectId") || "";

  // ── Chat state (từ hook) ──────────────────────────────────────
  const {
    sessions,
    activeSessionId,
    setActiveSessionId,
    loadingSessions,
    chatBusy,
    busySessionId,
    chatError,
    loadingHintIndex,
    setLoadingHintIndex,
    fetchSessions,
    fetchMessages,
    createSession,
    sendMessage,
    renameSession,
    deleteSession,
  } = useChatSessions(classId);

  // ── Menu state (từ hook) ──────────────────────────────────────
  const {
    menuOpenSessionId,
    setMenuOpenSessionId,
    menuPosition,
    renameDialogSession,
    renameInput,
    setRenameInput,
    deleteDialogSession,
    setDeleteDialogSession,
    openMenu,
    openRenameDialog,
    closeRenameDialog,
  } = useSessionMenu();

  // ── Local state ───────────────────────────────────────────────
  const [documents, setDocuments] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [docsOpen, setDocsOpen] = useState(true);
  const [selectedDocId, setSelectedDocId] = useState(null);   // null = tất cả tài liệu
  const [selectedDocName, setSelectedDocName] = useState(""); // tên hiển thị
  const [input, setInput] = useState("");
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 992 : false
  );
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 992 : true
  );
  const [historyOpen, setHistoryOpen] = useState(true);
  const [selectedModel, setSelectedModel] = useState(MODELS[0].value);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("chat");

  const textareaRef = useRef(null);
  const messagesRef = useRef(null);
  const messagesEndRef = useRef(null);

  // ── Derived values ────────────────────────────────────────────
  const activeSession = useMemo(
    () => sessions.find((s) => s._id === activeSessionId) || sessions[0] || null,
    [sessions, activeSessionId]
  );

  const menuSession = useMemo(
    () => sessions.find((s) => s._id === menuOpenSessionId) || null,
    [sessions, menuOpenSessionId]
  );

  const streamScrollKey = useMemo(() => {
    const msgs = activeSession?.messages || [];
    const last = msgs[msgs.length - 1];
    if (!last) return "";
    return `${last._id || "last"}:${(last.text || "").length}:${last.isStreaming ? 1 : 0}`;
  }, [activeSession?.messages]);

  const isActiveSessionBusy = Boolean(chatBusy && activeSession?._id && busySessionId === activeSession._id);

  const selectedSubject = useMemo(() => {
    const subjectId = searchParams.get("subjectId") || "";
    const subjectName = searchParams.get("subjectName") || "";
    const subjectCode = searchParams.get("subjectCode") || "";
    const className = searchParams.get("className") || "";
    const classCode = searchParams.get("classCode") || "";
    return {
      subjectId,
      subjectName,
      subjectCode,
      className,
      classCode,
      hasSelection: Boolean(subjectId || subjectName || subjectCode || className || classCode),
    };
  }, [searchParams]);

  // ── Effects ───────────────────────────────────────────────────
  useEffect(() => { fetchSessions(); }, [fetchSessions]);
  useEffect(() => { if (activeSessionId) fetchMessages(activeSessionId); }, [activeSessionId, fetchMessages]);
  useEffect(() => { fetchDocuments(); }, [classId]); // eslint-disable-line react-hooks/exhaustive-deps
  // Reset selected doc khi chuyển lớp
  useEffect(() => { setSelectedDocId(null); setSelectedDocName(""); }, [classId]);

  useEffect(() => {
    const onResize = () => {
      const m = window.innerWidth < 992;
      setIsMobile(m);
      setSidebarOpen(!m);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const handleOutside = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[data-model-menu]") || target.closest("[data-model-btn]")) return;
      setModelMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    if (!chatBusy) { setLoadingHintIndex(0); return; }
    const id = window.setInterval(
      () => setLoadingHintIndex((p) => (p + 1) % LOADING_HINTS.length),
      1200
    );
    return () => window.clearInterval(id);
  }, [chatBusy, setLoadingHintIndex]);

  const scrollToLatest = useCallback((behavior = "auto") => {
    if (activeTab !== "chat") return;
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior, block: "end" });
      return;
    }
    if (messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [activeTab]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => scrollToLatest("auto"));
    return () => window.cancelAnimationFrame(id);
  }, [activeSessionId, scrollToLatest]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => scrollToLatest("smooth"));
    return () => window.cancelAnimationFrame(id);
  }, [activeSession?.messages?.length, streamScrollKey, chatBusy, scrollToLatest]);

  // ── Fetch documents ───────────────────────────────────────────
  const fetchDocuments = useCallback(async (silent = false) => {
    if (!classId) return;
    if (!silent) setLoadingDocs(true);
    try {
      const r = await fetch(`${API}/classes/${classId}/documents`, { headers: authH() });
      if (r.ok) {
        const data = await r.json();
        setDocuments((data.documents || []).filter((d) => d.status === "ready"));
      }
    } catch { /* ignore */ }
    finally { if (!silent) setLoadingDocs(false); }
  }, [classId]);

  // ── Handlers ──────────────────────────────────────────────────
  const handleInputChange = (e) => {
    setInput(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height =
        Math.min(textareaRef.current.scrollHeight, 240) + "px";
    }
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text) return;
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    await sendMessage({ text, activeSession, selectedModel, docId: selectedDocId || "" });
  };

  const handleSelectDoc = (doc) => {
    if (selectedDocId === doc._id) {
      // Click lại → bỏ chọn
      setSelectedDocId(null);
      setSelectedDocName("");
    } else {
      setSelectedDocId(doc._id);
      setSelectedDocName(fixDisplayFilename(doc.originalName));
    }
  };

  const handleCreateSession = async () => {
    const empty = sessions.find(
      (s) => !s.messages?.some((m) => m.role === "user" && m.text.trim())
    );
    if (empty) {
      setActiveSessionId(empty._id);
      if (isMobile) setSidebarOpen(false);
      return;
    }
    try {
      await createSession();
      if (isMobile) setSidebarOpen(false);
    } catch (err) {
      // error surfaced via hook
    }
  };

  const handleConfirmRename = async () => {
    const trimmed = renameInput.trim();
    if (!trimmed || !renameDialogSession) return;
    await renameSession(renameDialogSession._id, trimmed, closeRenameDialog);
  };

  const handleConfirmDelete = async () => {
    await deleteSession(deleteDialogSession._id, activeSessionId);
    setMenuOpenSessionId(null);
    setDeleteDialogSession(null);
  };

  // ── Render ────────────────────────────────────────────────────
  return (
    <div
      style={{
        height: "100vh",
        width: "100%",
        display: "flex",
        background: "#f5f0e8",
        backgroundImage: "radial-gradient(circle, #00000018 1px, transparent 1px)",
        backgroundSize: "20px 20px",
        fontFamily: FONT,
        overflow: "hidden",
      }}
    >
      <style>{`
        @keyframes chatBusyWave {
          0%, 100% { transform: translateY(0) scale(0.86); opacity: 0.6; }
          50% { transform: translateY(-7px) scale(1); opacity: 1; }
        }
      `}</style>

      {/* Mobile backdrop */}
      {isMobile && (
        <button
          onClick={() => setSidebarOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "#00000055",
            border: "none",
            zIndex: 20,
            padding: 0,
            cursor: "pointer",
            opacity: sidebarOpen ? 1 : 0,
            pointerEvents: sidebarOpen ? "auto" : "none",
            transition: "opacity 0.18s ease",
          }}
          aria-label="Đóng sidebar"
        />
      )}

      {/* ── Sidebar ── */}
      <aside
        style={{
          position: isMobile ? "fixed" : "relative",
          left: 0,
          top: 0,
          bottom: 0,
          width: isMobile ? MOBILE_SIDEBAR_WIDTH : sidebarOpen ? 360 : 0,
          transform: isMobile ? (sidebarOpen ? "translateX(0)" : "translateX(-100%)") : "none",
          transition: isMobile ? "transform 0.24s ease" : "width 0.22s ease",
          background: "#f5f0e8",
          borderRight: isMobile || sidebarOpen ? "3px solid #000" : "none",
          overflow: "hidden",
          zIndex: 30,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: isMobile ? MOBILE_SIDEBAR_WIDTH : 360,
            height: "100%",
            padding: "14px 12px",
            overflowY: "auto",
          }}
        >
          {/* Header sidebar */}
          <div
            style={{
              border: "3px solid #000",
              background: "#fff",
              boxShadow: "6px 6px 0 #000",
              padding: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <button
              onClick={() => navigate("/dashboard")}
              onMouseEnter={nb.hover}
              onMouseLeave={nb.leave}
              onMouseDown={nb.down}
              onMouseUp={nb.up}
              style={{
                border: "2px solid #000",
                background: "#ffe500",
                color: "#000",
                width: 32,
                height: 32,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                boxShadow: "4px 4px 0 #000",
                padding: 0,
                transition: "all 0.1s ease",
              }}
              title="Quay lại Dashboard"
            >
              <FontAwesomeIcon icon={faArrowLeft} />
            </button>

            <h2 style={{ margin: 0, fontWeight: 900, fontSize: 18, textTransform: "uppercase" }}>
              IntelliTutor
            </h2>

            <button
              onClick={() => setActiveTab((p) => (p === "chat" ? "quiz" : "chat"))}
              onMouseEnter={nb.hover}
              onMouseLeave={nb.leave}
              onMouseDown={nb.down}
              onMouseUp={nb.up}
              style={{
                border: "2px solid #000",
                background: activeTab === "quiz" ? "#9ef0ff" : "#ffe500",
                color: "#000",
                padding: "5px 10px",
                fontSize: 11,
                fontWeight: 900,
                letterSpacing: 0.7,
                textTransform: "uppercase",
                cursor: "pointer",
                boxShadow: "2px 2px 0 #000",
                transition: "all 0.1s ease",
                fontFamily: FONT,
                minWidth: 110,
                whiteSpace: "nowrap",
              }}
            >
              <FontAwesomeIcon
                icon={activeTab === "quiz" ? faComment : faListCheck}
                style={{ marginRight: 6 }}
              />
              {activeTab === "quiz" ? "Chat" : "Bài tập"}
            </button>
          </div>

          {/* Subject info */}
          {(user || selectedSubject.hasSelection) && (
            <SubjectInfo user={user} subject={selectedSubject} />
          )}

          {/* Documents */}
          <DocFilterPanel
            documents={documents}
            loadingDocs={loadingDocs}
            docsOpen={docsOpen}
            setDocsOpen={setDocsOpen}
            selectedDocId={selectedDocId}
            onSelectDoc={handleSelectDoc}
            onRefresh={() => fetchDocuments(false)}
          />

          {/* Chat history */}
          <SessionList
            sessions={sessions}
            activeSessionId={activeSessionId}
            isMobile={isMobile}
            historyOpen={historyOpen}
            setHistoryOpen={setHistoryOpen}
            loadingSessions={loadingSessions}
            chatError={chatError}
            onSelectSession={(id) => {
              setActiveSessionId(id);
              if (isMobile) setSidebarOpen(false);
            }}
            onCreateSession={handleCreateSession}
            onOpenMenu={openMenu}
          />
        </div>
      </aside>

      {/* ── Main ── */}
      <main
        style={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          padding: isMobile ? 10 : 14,
        }}
      >
        {/* Header */}
        <div
          style={{
            border: "3px solid #000",
            background: "#ffe500",
            padding: "8px 12px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            zIndex: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              onClick={() => setSidebarOpen((p) => !p)}
              style={{
                border: "2px solid #000",
                background: "#fff",
                padding: "6px 10px",
                fontWeight: 900,
                cursor: "pointer",
                flexShrink: 0,
                boxShadow: "2px 2px 0 #000",
              }}
            >
              <FontAwesomeIcon icon={faBars} />
            </button>
            <h1
              style={{
                margin: 0,
                fontSize: isMobile ? 16 : 22,
                fontWeight: 900,
                textTransform: "uppercase",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {activeSession?.title || "Đoạn chat mới"}
            </h1>
          </div>

          {user && (
            <span
              style={{
                border: "2px solid #000",
                background: "#000",
                color: "#ffe500",
                padding: "4px 10px",
                fontSize: 10,
                fontWeight: 900,
                letterSpacing: 1.2,
                textTransform: "uppercase",
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              SINH VIÊN
            </span>
          )}
        </div>

        {/* Quiz tab */}
        {activeTab === "quiz" && (
          <div
            style={{
              flex: 1,
              minHeight: 0,
              border: "3px solid #000",
              borderTop: "none",
              background: "#fff",
              boxShadow: isMobile ? "4px 4px 0 #000" : "8px 8px 0 #000",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <StudentQuizPanel classId={classId} />
          </div>
        )}

        {/* Chat tab */}
        {activeTab === "chat" && (
          <div
            style={{
              border: "3px solid #000",
              borderTop: "none",
              background: "#fff",
              boxShadow: isMobile ? "4px 4px 0 #000" : "8px 8px 0 #000",
              flex: 1,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Messages */}
            <div
              ref={messagesRef}
              style={{
                flex: 1,
                padding: 16,
                overflowY: "auto",
                background: "#faf7f2",
                display: "grid",
                gap: 10,
              }}
            >
              {(activeSession?.messages || []).map((msg, idx) => {
                if (msg.role === "assistant" && msg.isStreaming && !msg.text) return null;
                return <ChatMessageItem key={msg._id || `${msg.role}-${idx}`} msg={msg} />;
              })}
              {isActiveSessionBusy &&
                !(activeSession?.messages || []).some((m) => m.isStreaming && m.text) && (
                  <ChatLoadingIndicator
                    hintIndex={loadingHintIndex}
                    hints={LOADING_HINTS}
                    waveColors={LOADING_WAVE_COLORS}
                  />
                )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input area */}
            <div style={{ borderTop: "3px solid #000", padding: 12, background: "#fff" }}>
              {/* Badge file đang chọn */}
              {selectedDocId && (
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 8,
                  padding: "5px 10px",
                  border: "2px solid #000",
                  background: "#9ef0ff",
                  boxShadow: "2px 2px 0 #000",
                  fontSize: 12,
                  fontWeight: 800,
                }}>
                  <FontAwesomeIcon icon={faFile} style={{ fontSize: 11 }} />
                  <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    Đang hỏi về: <strong>{selectedDocName}</strong>
                  </span>
                  <button
                    onClick={() => { setSelectedDocId(null); setSelectedDocName(""); }}
                    style={{
                      border: "none",
                      background: "transparent",
                      cursor: "pointer",
                      fontWeight: 900,
                      fontSize: 14,
                      padding: "0 4px",
                      lineHeight: 1,
                    }}
                    title="Bỏ chọn file"
                  >×</button>
                </div>
              )}
              {isMobile ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <ModelSelector
                    models={MODELS}
                    selected={selectedModel}
                    open={modelMenuOpen}
                    onToggle={() => setModelMenuOpen((p) => !p)}
                    onSelect={(v) => { setSelectedModel(v); setModelMenuOpen(false); }}
                    isMobile={isMobile}
                  />
                  <div style={{ display: "flex", gap: 10, alignItems: "stretch" }}>
                    <textarea
                      ref={textareaRef}
                      value={input}
                      onChange={handleInputChange}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing) return;
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSend();
                        }
                      }}
                      placeholder={selectedDocId ? `Hỏi về ${selectedDocName}...` : "Nhập câu hỏi của em..."}
                      style={{
                        flex: 1,
                        border: "3px solid #000",
                        padding: "12px 10px",
                        fontFamily: FONT,
                        fontWeight: 600,
                        fontSize: 14,
                        outline: "none",
                        resize: "none",
                        minHeight: 48,
                        maxHeight: 120,
                      }}
                    />
                    <button
                      onClick={handleSend}
                      disabled={chatBusy}
                      style={{
                        border: "3px solid #000",
                        background: "#000",
                        color: "#ffe500",
                        padding: "0 22px",
                        fontWeight: 900,
                        cursor: chatBusy ? "not-allowed" : "pointer",
                        boxShadow: "4px 4px 0 #000",
                        minHeight: 48,
                        opacity: chatBusy ? 0.7 : 1,
                      }}
                    >
                      Gửi
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ display: "flex", gap: 10, alignItems: "stretch", flexWrap: "wrap" }}>
                  <ModelSelector
                    models={MODELS}
                    selected={selectedModel}
                    open={modelMenuOpen}
                    onToggle={() => setModelMenuOpen((p) => !p)}
                    onSelect={(v) => { setSelectedModel(v); setModelMenuOpen(false); }}
                    isMobile={isMobile}
                  />

                  <textarea
                    ref={textareaRef}
                    value={input}
                    onChange={handleInputChange}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing) return;
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder={selectedDocId ? `Hỏi về ${selectedDocName}...` : "Nhập câu hỏi của em..."}
                    style={{
                      flex: 1,
                      minWidth: 220,
                      border: "3px solid #000",
                      padding: "12px 10px",
                      fontFamily: FONT,
                      fontWeight: 600,
                      fontSize: 14,
                      outline: "none",
                      resize: "none",
                      minHeight: 48,
                      maxHeight: 120,
                    }}
                  />

                  <button
                    onClick={handleSend}
                    disabled={chatBusy}
                    style={{
                      border: "3px solid #000",
                      background: "#000",
                      color: "#ffe500",
                      padding: "0 22px",
                      fontWeight: 900,
                      cursor: chatBusy ? "not-allowed" : "pointer",
                      boxShadow: "4px 4px 0 #000",
                      minHeight: 48,
                      opacity: chatBusy ? 0.7 : 1,
                    }}
                  >
                    Gửi
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ── Overlays ── */}
      {menuSession && (
        <SessionContextMenu
          position={menuPosition}
          onRename={() => { openRenameDialog(menuSession); setMenuOpenSessionId(null); }}
          onDelete={() => { setDeleteDialogSession(menuSession); setMenuOpenSessionId(null); }}
        />
      )}

      {renameDialogSession && (
        <RenameDialog
          session={renameDialogSession}
          value={renameInput}
          onChange={setRenameInput}
          onConfirm={handleConfirmRename}
          onClose={closeRenameDialog}
        />
      )}

      {deleteDialogSession && (
        <DeleteDialog
          session={deleteDialogSession}
          onConfirm={handleConfirmDelete}
          onClose={() => setDeleteDialogSession(null)}
        />
      )}
    </div>
  );
};

// ─── Sub-components ────────────────────────────────────────────────────────────

const SubjectInfo = ({ user, subject }) => (
  <div
    style={{
      border: "3px solid #000",
      background: "#fff",
      boxShadow: "6px 6px 0 #000",
      padding: 12,
      marginTop: 12,
      display: "grid",
      gap: 8,
    }}
  >
    {user && (
      <InfoRow label="Người dùng" value={user.name || user.email || "Học sinh"} />
    )}
    {subject.subjectCode && (
      <div style={{ display: "grid", gap: 4 }}>
        <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: "#666", textTransform: "uppercase" }}>
          Mã môn
        </p>
        <span
          style={{
            border: "2px solid #000",
            background: "#ffe500",
            padding: "3px 8px",
            fontSize: 12,
            fontWeight: 900,
            letterSpacing: 1,
            justifySelf: "start",
            display: "inline-block",
          }}
        >
          {subject.subjectCode}
        </span>
      </div>
    )}
    {subject.subjectName && (
      <InfoRow label="Tên môn học" value={subject.subjectName} />
    )}
    {(subject.className || subject.classCode) && (
      <InfoRow label="Lớp học" value={subject.className || subject.classCode} />
    )}
  </div>
);

const InfoRow = ({ label, value }) => (
  <div style={{ display: "grid", gap: 4 }}>
    <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: "#666", textTransform: "uppercase" }}>
      {label}
    </p>
    <p style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>{value}</p>
  </div>
);

const DocFilterPanel = ({ documents, loadingDocs, docsOpen, setDocsOpen, selectedDocId, onSelectDoc, onRefresh }) => (
  <div
    style={{
      border: "3px solid #000",
      background: "#fff",
      boxShadow: "6px 6px 0 #000",
      padding: 16,
      marginTop: 12,
    }}
  >
    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <button
        onClick={() => setDocsOpen((p) => !p)}
        style={{
          flex: 1,
          border: "2px solid #000",
          background: selectedDocId ? "#ffe500" : "#f5f0e8",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "8px 10px",
          cursor: "pointer",
          fontWeight: 900,
          letterSpacing: 1.4,
          textTransform: "uppercase",
          fontSize: 11,
          fontFamily: FONT,
          transition: "background 0.15s ease",
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {selectedDocId && <FontAwesomeIcon icon={faFilter} style={{ color: "#000" }} />}
          Tài liệu môn học {documents.length > 0 && `(${documents.length})`}
        </span>
        <FontAwesomeIcon icon={docsOpen ? faCaretUp : faCaretDown} />
      </button>
      <button
        onClick={onRefresh}
        onMouseEnter={nb.hover} onMouseLeave={nb.leave}
        onMouseDown={nb.down} onMouseUp={nb.up}
        style={{
          border: "2px solid #000", background: "#ffe500",
          padding: "8px 10px", fontWeight: 900, cursor: "pointer",
          display: "flex", alignItems: "center", justifyContent: "center",
          boxShadow: "4px 4px 0 #000", transition: "all 0.1s ease",
        }}
        title="Làm mới"
      >
        <FontAwesomeIcon icon={faRotateRight} />
      </button>
    </div>

    {docsOpen && (
      <div style={{ marginTop: 10, maxHeight: 300, overflowY: "auto", display: "grid", gap: 6, paddingRight: 2 }}>
        {loadingDocs ? (
          <p style={{ padding: "8px 0", textAlign: "center", fontSize: 12, color: "#888", fontWeight: 600 }}>
            Đang tải...
          </p>
        ) : documents.length === 0 ? (
          <p style={{ padding: "8px 0", textAlign: "center", fontSize: 12, color: "#aaa", fontWeight: 600 }}>
            Chưa có tài liệu nào.
          </p>
        ) : (
          <>
            {/* Tùy chọn "Tất cả" */}
            {documents.length > 1 && (
              <label style={{
                display: "flex", alignItems: "center", gap: 10,
                padding: "8px 10px",
                border: selectedDocId === null ? "2px solid #000" : "2px solid #ddd",
                background: selectedDocId === null ? "#ffe500" : "#f5f0e8",
                cursor: "pointer", fontFamily: FONT,
                boxShadow: selectedDocId === null ? "3px 3px 0 #000" : "none",
                transition: "all 0.1s ease",
                margin: 0
              }}>
                <input type="checkbox" checked={selectedDocId === null}
                  onChange={() => onSelectDoc({ _id: null })}
                  style={{ accentColor: "#000", width: 16, height: 16, cursor: "pointer", flexShrink: 0, margin: 0 }}
                />
                <span style={{ fontWeight: 800, fontSize: 13 }}>Tất cả tài liệu</span>
              </label>
            )}

            {/* Danh sách từng tài liệu */}
            {documents.map((doc) => {
              const isSelected = selectedDocId === doc._id;
              return (
                <label key={doc._id} style={{
                  border: isSelected ? "2px solid #000" : "2px solid #ddd",
                  background: isSelected ? "#ffe500" : "#f5f0e8",
                  padding: "8px 10px",
                  cursor: "pointer",
                  boxShadow: isSelected ? "3px 3px 0 #000" : "none",
                  transition: "all 0.1s ease",
                  display: "block",
                  margin: 0
                }}>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                    <div style={{ paddingTop: 3 }}>
                      <input
                        type="checkbox"
                        checked={!!isSelected}
                        onChange={() => onSelectDoc(doc)}
                        style={{ accentColor: "#000", width: 16, height: 16, cursor: "pointer", margin: 0 }}
                      />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ margin: 0, fontWeight: 800, fontSize: 13, wordBreak: "break-all" }}>
                        {fixDisplayFilename(doc.originalName)}
                      </p>
                      <p style={{ margin: "4px 0 0", color: "#666", fontSize: 12 }}>
                        {fmtSize(doc.size)}{doc.pageCount ? ` · ${doc.pageCount} trang` : ""}
                      </p>
                    </div>
                  </div>
                </label>
              );
            })}
          </>
        )}
      </div>
    )}
  </div>
);

const DocsPanel = ({ documents, loadingDocs, docsOpen, setDocsOpen, onRefresh }) => (
  <div
    style={{
      border: "3px solid #000",
      background: "#fff",
      boxShadow: "6px 6px 0 #000",
      padding: 16,
      marginTop: 12,
    }}
  >
    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <button
        onClick={() => setDocsOpen((p) => !p)}
        style={{
          flex: 1,
          border: "2px solid #000",
          background: "#f5f0e8",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "8px 10px",
          cursor: "pointer",
          fontWeight: 900,
          letterSpacing: 1.4,
          textTransform: "uppercase",
          fontSize: 11,
          fontFamily: FONT,
        }}
      >
        Tài liệu môn học {documents.length > 0 && `(${documents.length})`}
        <FontAwesomeIcon icon={docsOpen ? faCaretUp : faCaretDown} />
      </button>
      <button
        onClick={onRefresh}
        onMouseEnter={nb.hover}
        onMouseLeave={nb.leave}
        onMouseDown={nb.down}
        onMouseUp={nb.up}
        style={{
          border: "2px solid #000",
          background: "#ffe500",
          padding: "8px 10px",
          fontWeight: 900,
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "4px 4px 0 #000",
          transition: "all 0.1s ease",
        }}
        title="Làm mới"
      >
        <FontAwesomeIcon icon={faRotateRight} />
      </button>
    </div>

    {docsOpen && (
      <div
        style={{
          marginTop: 10,
          maxHeight: 220,
          overflowY: "auto",
          display: "grid",
          gap: 8,
          paddingRight: 2,
        }}
      >
        {loadingDocs ? (
          <p style={{ padding: "8px 0", textAlign: "center", fontSize: 12, color: "#888", fontWeight: 600 }}>
            Đang tải...
          </p>
        ) : documents.length === 0 ? (
          <p style={{ padding: "8px 0", textAlign: "center", fontSize: 12, color: "#aaa", fontWeight: 600 }}>
            Chưa có tài liệu nào.
          </p>
        ) : (
          documents.map((doc) => (
            <div key={doc._id} style={{ border: "2px solid #000", background: "#f5f0e8", padding: "8px 10px" }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
                <div style={{ flex: 1 }}>
                  <p style={{ margin: 0, fontWeight: 800, fontSize: 13, wordBreak: "break-all" }}>
                    {fixDisplayFilename(doc.originalName)}
                  </p>
                  <p style={{ margin: "3px 0 0", color: "#666", fontSize: 12 }}>
                    {fmtSize(doc.size)} · {new Date(doc.createdAt).toLocaleDateString("vi-VN")}
                  </p>
                </div>
                <button
                  onClick={() => downloadDocument(doc)}
                  style={{
                    border: "2px solid #000",
                    background: "#fff",
                    padding: "3px 8px",
                    fontWeight: 800,
                    cursor: "pointer",
                    fontSize: 11,
                    flexShrink: 0,
                    color: "#000",
                  }}
                  title="Tải xuống"
                >
                  <FontAwesomeIcon icon={faDownload} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    )}
  </div>
);

const ModelSelector = ({ models, selected, open, onToggle, onSelect, isMobile }) => (
  <div style={{ position: "relative", minWidth: isMobile ? "100%" : 160 }}>
    {open && (
      <div
        data-model-menu
        style={{
          position: "absolute",
          bottom: "calc(100% + 4px)",
          left: 0,
          width: "100%",
          background: "#fff",
          border: "1px solid #000",
          zIndex: 50,
          overflow: "hidden",
          borderRadius: "4px",
        }}
      >
        {models.map((m) => (
          <button
            key={m.value}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onSelect(m.value)}
            style={{
              width: "100%",
              textAlign: "left",
              border: "none",
              background: selected === m.value ? "#ffe500" : "#fff",
              padding: "10px 14px",
              cursor: "pointer",
              display: "flex",
              flexDirection: "column",
              transition: "background 0.1s ease",
              fontFamily: FONT,
            }}
          >
            <span style={{ fontWeight: 900, fontSize: 12, textTransform: "uppercase" }}>{m.label}</span>
            <span style={{ fontSize: 10, fontWeight: 700, color: selected === m.value ? "#000" : "#666" }}>
              {m.hint}
            </span>
          </button>
        ))}
      </div>
    )}
    <button
      data-model-btn
      onMouseDown={(e) => e.preventDefault()}
      onClick={onToggle}
      style={{
        width: "100%",
        height: "100%",
        border: "3px solid #000",
        background: "#fff",
        padding: "8px 12px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 8,
        cursor: "pointer",
        boxShadow: "4px 4px 0 #000",
        fontFamily: FONT,
      }}
    >
      <div style={{ textAlign: "left", overflow: "hidden" }}>
        <p style={{ margin: 0, fontSize: 9, fontWeight: 900, textTransform: "uppercase", color: "#777" }}>
          Model
        </p>
        <p style={{ margin: 0, fontSize: 12, fontWeight: 900, whiteSpace: "nowrap" }}>
          {models.find((m) => m.value === selected)?.label ?? selected}
        </p>
      </div>
      <FontAwesomeIcon icon={open ? faCaretDown : faCaretUp} style={{ fontSize: 12 }} />
    </button>
  </div>
);

const ChatMessageItem = React.memo(({ msg }) => (
  <div
    style={{
      maxWidth: "85%",
      justifySelf: msg.role === "user" ? "end" : "start",
      border: "3px solid #000",
      background: msg.role === "user" ? "#9ef0ff" : "#fff",
      padding: "10px 12px",
      boxShadow: "4px 4px 0 #000",
    }}
  >
    {msg.role === "user" ? (
      <div style={{ fontSize: 14, fontWeight: 700, wordBreak: "break-word" }}>
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            p: ({ children }) => <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{children}</p>,
            code: NeoBrutalCodeBlock,
          }}
        >
          {msg.text}
        </ReactMarkdown>
      </div>
    ) : (
      <CitationText text={msg.text} sources={msg.sources} isStreaming={msg.isStreaming} />
    )}
  </div>
));

export default StudentChat;