import { API } from "./chatConstants";

/** Trả về header Authorization từ localStorage */
export const authH = () => ({
  Authorization: `Bearer ${localStorage.getItem("token")}`,
});

/** Chuẩn hoá message từ API về dạng UI */
export const toUiMessage = (m) => ({
  _id: m._id || `${m.role}-${Date.now()}`,
  role: m.role,
  text: m.text || m.content || "",
  sources: Array.isArray(m.sources) ? m.sources : [],
  createdAt: m.createdAt,
});

/** Format ngày cập nhật sang tiếng Việt */
export const formatUpdatedAt = (raw) => {
  if (!raw) return "Vừa xong";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "Vừa xong";
  return d.toLocaleDateString("vi-VN");
};

/** Decode tên file có thể bị mã hoá URI */
export const fixDisplayFilename = (name = "") => {
  try {
    const decoded = decodeURIComponent(escape(String(name)));
    return decoded.includes("\ufffd") ? name : decoded;
  } catch {
    return name;
  }
};

/** Format bytes sang KB / MB */
export const fmtSize = (bytes) =>
  bytes >= 1048576
    ? `${(bytes / 1048576).toFixed(1)} MB`
    : `${Math.round(bytes / 1024)} KB`;

/** Trigger download file tài liệu */
export const downloadDocument = (doc) => {
  const token = localStorage.getItem("token");
  const a = document.createElement("a");
  a.href = `${API}/documents/${doc._id}/download?token=${token}`;
  a.download = doc.originalName;
  a.click();
};