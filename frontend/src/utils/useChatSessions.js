import { useCallback, useState } from "react";
import { API, LOADING_HINTS } from "./chatConstants";
import { authH, toUiMessage } from "./chatUtils";

/**
 * Hook quản lý sessions và gửi tin nhắn streaming.
 * Dùng chung cho StudentChat và TeacherChat.
 */
export const useChatSessions = (classId) => {
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [busySessionId, setBusySessionId] = useState(null);
  const [chatError, setChatError] = useState("");
  const [loadingHintIndex, setLoadingHintIndex] = useState(0);

  const fetchSessions = useCallback(async () => {
    if (!classId) return;
    setLoadingSessions(true);
    try {
      const r = await fetch(`${API}/classes/${classId}/sessions`, { headers: authH() });
      if (!r.ok) throw new Error("Không thể tải danh sách phiên chat");
      const data = await r.json();
      const mapped = (data.sessions || []).map((s) => ({
        _id: s._id,
        title: s.title,
        updatedAt: s.updatedAt,
        messages: [],
      }));
      setSessions(mapped);
      setActiveSessionId((prev) => {
        if (prev && mapped.some((s) => s._id === prev)) return prev;
        return mapped[0]?._id || null;
      });
    } catch (err) {
      setChatError(err.message || "Không thể tải lịch sử chat.");
    } finally {
      setLoadingSessions(false);
    }
  }, [classId]);

  const fetchMessages = useCallback(async (sessionId) => {
    if (!sessionId) return;
    try {
      const r = await fetch(`${API}/sessions/${sessionId}/messages`, { headers: authH() });
      if (!r.ok) throw new Error("Không thể tải tin nhắn");
      const data = await r.json();
      setSessions((prev) =>
        prev.map((s) =>
          s._id !== sessionId
            ? s
            : { ...s, messages: (data.messages || []).map(toUiMessage) }
        )
      );
    } catch (err) {
      setChatError(err.message || "Không thể tải tin nhắn của phiên.");
    }
  }, []);

  const createSession = useCallback(async () => {
    if (!classId) return null;
    const r = await fetch(`${API}/classes/${classId}/sessions`, {
      method: "POST",
      headers: { ...authH(), "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Đoạn chat mới" }),
    });
    if (!r.ok) throw new Error("Không thể tạo phiên chat mới.");
    const data = await r.json();
    const nextSession = {
      _id: data.session._id,
      title: data.session.title,
      updatedAt: data.session.updatedAt,
      messages: data.firstMessage ? [toUiMessage(data.firstMessage)] : [],
    };
    setSessions((prev) => [nextSession, ...prev]);
    setActiveSessionId(nextSession._id);
    return nextSession._id;
  }, [classId]);

  const pushMessage = (sessionId, message) =>
    setSessions((prev) =>
      prev.map((s) =>
        s._id !== sessionId
          ? s
          : { ...s, messages: [...s.messages, message], updatedAt: new Date().toISOString() }
      )
    );

  const updateStreamingMessage = (sessionId, assistantId, aiText) =>
    setSessions((prev) =>
      prev.map((s) =>
        s._id !== sessionId
          ? s
          : {
              ...s,
              messages: s.messages.map((m) =>
                m._id === assistantId ? { ...m, text: aiText } : m
              ),
              updatedAt: new Date().toISOString(),
            }
      )
    );

  const updateMessageSources = (sessionId, assistantId, sources) =>
    setSessions((prev) =>
      prev.map((s) =>
        s._id !== sessionId
          ? s
          : {
              ...s,
              messages: s.messages.map((m) =>
                m._id === assistantId ? { ...m, sources } : m
              ),
            }
      )
    );

  const finalizeMessage = (sessionId, assistantId) =>
    setSessions((prev) =>
      prev.map((s) =>
        s._id !== sessionId
          ? s
          : {
              ...s,
              messages: s.messages.map((m) =>
                m._id === assistantId ? { ...m, isStreaming: false } : m
              ),
            }
      )
    );

  const sendMessage = useCallback(
    async ({ text, activeSession, selectedModel, docId, onBusyChange, onHintChange }) => {
      if (!text || chatBusy) return;

      onBusyChange?.(true);
      setChatBusy(true);
      setChatError("");

      let currentSessionId = activeSession?._id;

      try {
        if (!currentSessionId) currentSessionId = await createSession();
        if (!currentSessionId) throw new Error("Không tạo được phiên chat.");
        setBusySessionId(currentSessionId);

        const optimisticUser = { _id: `u-${Date.now()}`, role: "user", text, sources: [] };
        pushMessage(currentSessionId, optimisticUser);

        const assistantId = `a-${Date.now()}`;
        pushMessage(currentSessionId, {
          _id: assistantId,
          role: "assistant",
          text: "",
          sources: [],
          isStreaming: true,
        });

        const res = await fetch(`${API}/sessions/${currentSessionId}/chat-stream`, {
          method: "POST",
          headers: { ...authH(), "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            classId,
            modelName: selectedModel,
            docId: docId || "",
            history: (activeSession?.messages || [])
              .filter((m) => !m.isStreaming && m.text?.trim())
              .slice(-6)
              .map((m) => ({ role: m.role, content: m.text })),
          }),
        });

        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          throw new Error(errorData.message || `Lỗi kết nối AI Server: ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let aiText = "";
        let aiSources = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const lines = decoder.decode(value, { stream: true }).split("\n");
          for (const line of lines) {
            if (!line.startsWith("data: ") || line.includes("[DONE]")) continue;
            try {
              const data = JSON.parse(line.slice(6));
              if (data.type === "token" && data.content) {
                aiText += data.content;
                updateStreamingMessage(currentSessionId, assistantId, aiText);
              } else if (data.type === "sources" && data.sources) {
                aiSources = data.sources;
                updateMessageSources(currentSessionId, assistantId, aiSources);
              } else if (data.type === "error") {
                throw new Error(data.content || "Lỗi từ AI Server");
              }
            } catch {
              // ignore invalid JSON chunks
            }
          }
        }

        finalizeMessage(currentSessionId, assistantId);
      } catch (err) {
        if (currentSessionId) {
          pushMessage(currentSessionId, {
            role: "assistant",
            text: `Xin lỗi, đã xảy ra lỗi: ${err.message}`,
            sources: [],
          });
        }
        setChatError(err.message || "Lỗi gửi tin nhắn");
      } finally {
        setChatBusy(false);
        setBusySessionId(null);
        onBusyChange?.(false);
        onHintChange?.(0);
      }
    },
    [chatBusy, createSession]
  );

  const renameSession = useCallback(async (sessionId, title, onSuccess) => {
    try {
      const r = await fetch(`${API}/sessions/${sessionId}`, {
        method: "PUT",
        headers: { ...authH(), "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      if (!r.ok) throw new Error("Không thể đổi tên phiên chat.");
      setSessions((prev) =>
        prev.map((s) =>
          s._id !== sessionId
            ? s
            : { ...s, title, updatedAt: new Date().toISOString() }
        )
      );
      onSuccess?.();
    } catch (err) {
      setChatError(err.message || "Không thể đổi tên phiên chat.");
    }
  }, []);

  const deleteSession = useCallback(async (sessionId, activeSessionId) => {
    try {
      await fetch(`${API}/sessions/${sessionId}`, {
        method: "DELETE",
        headers: authH(),
      });
    } catch {
      setChatError("Không thể xoá phiên chat.");
    }
    setSessions((prev) => {
      const remaining = prev.filter((s) => s._id !== sessionId);
      if (activeSessionId === sessionId)
        setActiveSessionId(remaining[0]?._id || null);
      return remaining;
    });
  }, []);

  return {
    sessions,
    setSessions,
    activeSessionId,
    setActiveSessionId,
    loadingSessions,
    chatBusy,
    busySessionId,
    setChatBusy,
    chatError,
    setChatError,
    loadingHintIndex,
    setLoadingHintIndex,
    fetchSessions,
    fetchMessages,
    createSession,
    pushMessage,
    sendMessage,
    renameSession,
    deleteSession,
  };
};