import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCaretDown,
  faCaretUp,
  faEllipsisVertical,
  faPlus,
} from "@fortawesome/free-solid-svg-icons";
import { FONT, SESSION_MENU_WIDTH, SESSION_MENU_HEIGHT } from "../utils/chatConstants";
import { nb } from "../utils/nbHandlers";
import { formatUpdatedAt } from "../utils/chatUtils";

/** ── Dialog đổi tên ──────────────────────────────────────── */
export const RenameDialog = ({ session, value, onChange, onConfirm, onClose }) => (
  <div
    style={{
      position: "fixed",
      inset: 0,
      background: "#00000066",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 100,
      padding: 14,
    }}
  >
    <div
      style={{
        width: "min(460px, 100%)",
        border: "3px solid #000",
        boxShadow: "8px 8px 0 #000",
        background: "#fff",
        padding: 16,
      }}
    >
      <h3 style={{ margin: 0, fontSize: 18, fontWeight: 900, textTransform: "uppercase" }}>
        Đổi tên đoạn chat
      </h3>
      <p style={{ margin: "8px 0 12px", fontSize: 13, color: "#555", fontWeight: 600 }}>
        Nhập tên mới cho đoạn chat hiện tại.
      </p>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onConfirm();
          if (e.key === "Escape") onClose();
        }}
        autoFocus
        style={{
          width: "100%",
          border: "3px solid #000",
          padding: "10px 12px",
          fontFamily: FONT,
          fontWeight: 700,
          fontSize: 14,
          outline: "none",
          boxSizing: "border-box",
        }}
      />
      <div style={{ marginTop: 12, display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
        <button
          onClick={onClose}
          style={{ border: "2px solid #000", background: "#fff", padding: "8px 12px", fontWeight: 800, cursor: "pointer" }}
        >
          Hủy
        </button>
        <button
          onClick={onConfirm}
          style={{ border: "2px solid #000", background: "#9ef0ff", padding: "8px 12px", fontWeight: 800, cursor: "pointer" }}
        >
          Lưu thay đổi
        </button>
      </div>
    </div>
  </div>
);

/** ── Dialog xác nhận xoá ─────────────────────────────────── */
export const DeleteDialog = ({ session, onConfirm, onClose }) => (
  <div
    style={{
      position: "fixed",
      inset: 0,
      background: "#00000066",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 101,
      padding: 14,
    }}
  >
    <div
      style={{
        width: "min(460px, 100%)",
        border: "3px solid #000",
        boxShadow: "8px 8px 0 #000",
        background: "#fff",
        padding: 16,
      }}
    >
      <h3 style={{ margin: 0, fontSize: 18, fontWeight: 900, textTransform: "uppercase" }}>
        Xóa đoạn chat
      </h3>
      <p style={{ margin: "8px 0 12px", fontSize: 13, color: "#555", fontWeight: 600 }}>
        Bạn có chắc muốn xóa đoạn chat "{session.title}" không?
      </p>
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
        <button
          onClick={onClose}
          style={{ border: "2px solid #000", background: "#fff", padding: "8px 12px", fontWeight: 800, cursor: "pointer" }}
        >
          Hủy
        </button>
        <button
          onClick={onConfirm}
          style={{ border: "2px solid #000", background: "#ffd5d5", color: "#8b0000", padding: "8px 12px", fontWeight: 800, cursor: "pointer" }}
        >
          Xóa
        </button>
      </div>
    </div>
  </div>
);

/** ── Context menu (Đổi tên / Xoá) ───────────────────────── */
export const SessionContextMenu = ({ position, onRename, onDelete }) => (
  <div
    data-chat-menu
    style={{
      position: "fixed",
      top: position.top,
      left: position.left,
      width: SESSION_MENU_WIDTH,
      border: "2px solid #000",
      background: "#1f1f1f",
      color: "#fff",
      boxShadow: "4px 4px 0 #000",
      zIndex: 80,
      overflow: "hidden",
    }}
  >
    <button
      onClick={onRename}
      style={{
        width: "100%",
        textAlign: "left",
        border: "none",
        borderBottom: "1px solid #444",
        background: "transparent",
        color: "#fff",
        cursor: "pointer",
        padding: "10px 12px",
        fontWeight: 700,
      }}
    >
      Đổi tên
    </button>
    <button
      onClick={onDelete}
      style={{
        width: "100%",
        textAlign: "left",
        border: "none",
        background: "transparent",
        color: "#ffb4b4",
        cursor: "pointer",
        padding: "10px 12px",
        fontWeight: 700,
      }}
    >
      Xóa
    </button>
  </div>
);

/** ── Danh sách session trong sidebar ─────────────────────── */
export const SessionList = ({
  sessions,
  activeSessionId,
  isMobile,
  historyOpen,
  setHistoryOpen,
  loadingSessions,
  chatError,
  onSelectSession,
  onCreateSession,
  onOpenMenu,
}) => (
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
        onClick={() => setHistoryOpen((p) => !p)}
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
        Lịch sử chat
        <span>
          <FontAwesomeIcon icon={historyOpen ? faCaretUp : faCaretDown} />
        </span>
      </button>
      <button
        onClick={onCreateSession}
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
          boxShadow: "4px 4px 0 #000",
          transition: "all 0.1s ease",
        }}
        title="Thêm đoạn chat mới"
      >
        <FontAwesomeIcon icon={faPlus} />
      </button>
    </div>

    {chatError && (
      <p style={{ margin: "8px 0 0", fontSize: 12, color: "#c00", fontWeight: 700 }}>{chatError}</p>
    )}

    {historyOpen && (
      <div
        style={{
          marginTop: 10,
          maxHeight: 260,
          overflowY: "auto",
          display: "grid",
          gap: 8,
          paddingRight: 2,
        }}
      >
        {loadingSessions && (
          <p style={{ margin: 0, textAlign: "center", fontSize: 12, color: "#777", fontWeight: 700 }}>
            Đang tải phiên chat...
          </p>
        )}
        {sessions.map((session) => {
          const active = session._id === activeSessionId;
          return (
            <div
              key={session._id}
              style={{
                border: "2px solid #000",
                background: active ? "#ffe500" : "#fff",
                padding: "8px 10px",
                position: "relative",
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                <button
                  onClick={() => {
                    onSelectSession(session._id);
                    if (isMobile) onSelectSession(session._id); // sidebar closes via callback
                  }}
                  style={{
                    flex: 1,
                    textAlign: "left",
                    border: "none",
                    background: "transparent",
                    cursor: "pointer",
                    padding: 0,
                    fontFamily: FONT,
                  }}
                >
                  <p style={{ margin: 0, fontWeight: 800, fontSize: 13 }}>{session.title}</p>
                  <p style={{ margin: "3px 0 0", color: "#666", fontSize: 12 }}>
                    {formatUpdatedAt(session.updatedAt)}
                  </p>
                </button>
                <button
                  data-chat-menu-btn
                  onClick={(e) => onOpenMenu(e, session._id)}
                  style={{
                    border: "2px solid #000",
                    background: "#fff",
                    width: 28,
                    height: 28,
                    fontWeight: 900,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    lineHeight: 1,
                    padding: 0,
                  }}
                  aria-label="Mở menu"
                >
                  <FontAwesomeIcon icon={faEllipsisVertical} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    )}
  </div>
);

/** ── Khu vực loading indicator khi AI đang trả lời ───────── */
export const ChatLoadingIndicator = ({ hintIndex, hints, waveColors }) => (
  <div
    style={{
      maxWidth: "85%",
      justifySelf: "start",
      border: "3px solid #000",
      background: "#fff",
      padding: "10px 12px",
      boxShadow: "4px 4px 0 #000",
    }}
  >
    <p style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 700 }}>{hints[hintIndex]}</p>
    <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          style={{
            width: 14,
            height: 14,
            borderRadius: "999px",
            border: "2px solid #000",
            background: waveColors[i],
            animation: "chatBusyWave 0.9s ease-in-out infinite",
            animationDelay: `${i * 0.12}s`,
          }}
        />
      ))}
    </div>
  </div>
);