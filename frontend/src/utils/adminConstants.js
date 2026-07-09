import * as XLSX from "xlsx";

export const FONT = "'Bricolage Grotesque', system-ui, Arial, sans-serif";
export const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export const authH = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });
export const jsonH = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}`, "Content-Type": "application/json" });

export const dlXLSX = (rows, filename, sheetName = "Template") => {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const array = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const blob = new Blob([array], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

export const dlBulkTemplate = () => {
  try {
    const wb = XLSX.utils.book_new();
    const coursesWs = XLSX.utils.aoa_to_sheet([
      ["code", "name", "description"],
      ["IT001", "Nhập môn lập trình", "Môn học cơ sở về lập trình"],
      ["MA101", "Giải tích 1", ""],
    ]);
    XLSX.utils.book_append_sheet(wb, coursesWs, "Courses");
    const classesWs = XLSX.utils.aoa_to_sheet([
      ["courseCode", "code", "name", "semester"],
      ["IT001", "N01", "Lớp N01 - Thứ 2 tiết 1-3", "HK1-2025"],
      ["IT001", "N02", "Lớp N02 - Thứ 4 tiết 7-9", "HK1-2025"],
    ]);
    XLSX.utils.book_append_sheet(wb, classesWs, "Classes");
    const membersWs = XLSX.utils.aoa_to_sheet([
      ["courseCode", "classCode", "email"],
      ["IT001", "N01", "sinhvien01@student.hcmus.edu.vn"],
      ["IT001", "N01", "giangvien01@hcmus.edu.vn"],
    ]);
    XLSX.utils.book_append_sheet(wb, membersWs, "Members");
    XLSX.writeFile(wb, "data_template.xlsx");
  } catch (err) {
    console.error("Error generating template:", err);
    alert("Lỗi tạo mẫu Excel");
  }
};

export const loadNav = () => {
  try { return JSON.parse(localStorage.getItem("adminNav") || "{}"); } catch { return {}; }
};
export const saveNav = (patch) => {
  try {
    const cur = loadNav();
    localStorage.setItem("adminNav", JSON.stringify({ ...cur, ...patch }));
  } catch { return; }
};

// Neo-brutalism hover handlers
export const bH = (e) => { e.currentTarget.style.transform = "translate(2px,2px)"; e.currentTarget.style.boxShadow = "2px 2px 0 #000"; };
export const bL = (e) => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "4px 4px 0 #000"; };
export const bD = (e) => { e.currentTarget.style.transform = "translate(3px,3px)"; e.currentTarget.style.boxShadow = "1px 1px 0 #000"; };
export const bU = (e) => { e.currentTarget.style.transform = "translate(2px,2px)"; e.currentTarget.style.boxShadow = "2px 2px 0 #000"; };
export const dH = (e) => { e.currentTarget.style.transform = "translate(2px,2px)"; e.currentTarget.style.boxShadow = "2px 2px 0 #8b0000"; };
export const dL = (e) => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "4px 4px 0 #8b0000"; };
export const dD = (e) => { e.currentTarget.style.transform = "translate(3px,3px)"; e.currentTarget.style.boxShadow = "1px 1px 0 #8b0000"; };
export const dU = (e) => { e.currentTarget.style.transform = "translate(2px,2px)"; e.currentTarget.style.boxShadow = "2px 2px 0 #8b0000"; };