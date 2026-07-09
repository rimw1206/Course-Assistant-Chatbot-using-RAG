// Shared constants for chat components
export const FONT = "'Bricolage Grotesque', system-ui, Arial, sans-serif";
export const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export const MOBILE_SIDEBAR_WIDTH = "min(360px, calc(100vw - 56px))";
export const SESSION_MENU_WIDTH = 170;
export const SESSION_MENU_HEIGHT = 84;
export const VIEWPORT_EDGE_GAP = 8;

export const LOADING_HINTS = [
  "Đang phân tích câu hỏi...",
  "Đang lục lại kiến thức trong giáo trình...",
  "Đang soạn câu trả lời...",
];
export const LOADING_WAVE_COLORS = ["#ffe500", "#b8ff9f", "#9ef0ff"];