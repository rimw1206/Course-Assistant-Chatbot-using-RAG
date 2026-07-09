import { useCallback, useEffect, useState } from "react";
import { SESSION_MENU_WIDTH, SESSION_MENU_HEIGHT, VIEWPORT_EDGE_GAP } from "./chatConstants";

/**
 * Hook quản lý context menu của session (đổi tên / xoá).
 * Tách ra để dùng chung giữa StudentChat và TeacherChat.
 */
export const useSessionMenu = () => {
  const [menuOpenSessionId, setMenuOpenSessionId] = useState(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
  const [renameDialogSession, setRenameDialogSession] = useState(null);
  const [renameInput, setRenameInput] = useState("");
  const [deleteDialogSession, setDeleteDialogSession] = useState(null);

  // Đóng menu khi click ra ngoài
  useEffect(() => {
    const handleOutside = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (
        target.closest("[data-chat-menu]") ||
        target.closest("[data-chat-menu-btn]") ||
        target.closest("[data-model-menu]") ||
        target.closest("[data-model-btn]")
      )
        return;
      setMenuOpenSessionId(null);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Đóng menu khi scroll / resize
  useEffect(() => {
    const close = () => setMenuOpenSessionId(null);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, []);

  const openMenu = useCallback((e, sessionId) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const canDown = rect.bottom + 6 + SESSION_MENU_HEIGHT <= vh - VIEWPORT_EDGE_GAP;
    const rawTop = canDown
      ? rect.bottom + 6
      : rect.top - 6 - SESSION_MENU_HEIGHT;
    const rawLeft = rect.right - SESSION_MENU_WIDTH;
    setMenuPosition({
      top: Math.min(Math.max(VIEWPORT_EDGE_GAP, rawTop), vh - SESSION_MENU_HEIGHT - VIEWPORT_EDGE_GAP),
      left: Math.min(Math.max(VIEWPORT_EDGE_GAP, rawLeft), vw - SESSION_MENU_WIDTH - VIEWPORT_EDGE_GAP),
    });
    setMenuOpenSessionId((prev) => (prev === sessionId ? null : sessionId));
  }, []);

  const openRenameDialog = useCallback((session) => {
    setRenameDialogSession(session);
    setRenameInput(session.title);
  }, []);

  const closeRenameDialog = useCallback(() => {
    setRenameDialogSession(null);
    setRenameInput("");
  }, []);

  return {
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
  };
};