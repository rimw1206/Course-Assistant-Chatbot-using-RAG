import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTriangleExclamation, faXmark } from "@fortawesome/free-solid-svg-icons";
import { FONT, bH, bL, bD, bU } from "../utils/adminConstants";

export const RoleBadge = ({ role }) => {
  const map = { student: ["#9ef0ff", "Sinh viên"], teacher: ["#b8ff9f", "Giảng viên"], admin: ["#ffe500", "Admin"] };
  const [bg, label] = map[role] || ["#eee", role];
  return <span style={{ background: bg, border: "2px solid #000", padding: "1px 8px", fontSize: 11, fontWeight: 900, textTransform: "uppercase", letterSpacing: 0.8, whiteSpace: "nowrap" }}>{label}</span>;
};

export const StatCard = ({ label, value, color = "#fff" }) => (
  <div style={{ flex: 1, minWidth: 130, border: "3px solid #000", background: color, boxShadow: "5px 5px 0 #000", padding: "14px 18px" }}>
    <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1.6, textTransform: "uppercase", color: "#555" }}>{label}</p>
    <p style={{ margin: "6px 0 0", fontSize: 30, fontWeight: 900 }}>{value ?? "—"}</p>
  </div>
);

export const UploadResult = ({ result }) => {
  if (!result) return null;
  const ok = result.ok;
  return (
    <div style={{ marginTop: 14, border: `2px solid ${ok ? "#090" : "#c00"}`, background: ok ? "#f0fff4" : "#fff0f0", padding: "12px 14px" }}>
      <p style={{ margin: 0, fontWeight: 800, fontSize: 15, color: ok ? "#060" : "#900" }}>{result.message}</p>
      {result.errors?.length > 0 && (
        <details style={{ marginTop: 8 }}>
          <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: 15, color: "#900" }}>{result.errors.length} dòng lỗi (bấm để xem)</summary>
          <ul style={{ margin: "6px 0 0 16px", fontSize: 13, color: "#700" }}>{result.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </details>
      )}
    </div>
  );
};

export const Modal = ({ title, children, onClose }) => (
  <div style={{ position: "fixed", inset: 0, background: "#00000066", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: 14 }}>
    <div style={{ width: "min(500px,100%)", border: "3px solid #000", boxShadow: "10px 10px 0 #000", background: "#fff", padding: 28 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 20 }}>
        <h3 style={{ margin: 0, fontSize: 20, fontWeight: 900, textTransform: "uppercase" }}>{title}</h3>
        {onClose && (
          <button onClick={onClose} style={{ border: "2px solid #000", borderRadius: 0, background: "#fff", width: 32, height: 32, padding: 0, lineHeight: 1, fontWeight: 900, fontSize: 18, fontFamily: FONT, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, appearance: "none", WebkitAppearance: "none" }}>
            <FontAwesomeIcon icon={faXmark} />
          </button>
        )}
      </div>
      {children}
    </div>
  </div>
);

export const ErrorBanner = ({ msg }) => (
  <div style={{ border: "2px solid #c00", background: "#fff0f0", padding: "10px 14px", marginBottom: 14, fontSize: 13, fontWeight: 700, color: "#900" }}>
    <FontAwesomeIcon icon={faTriangleExclamation} /> {msg}
  </div>
);

export const Field = ({ label, value, onChange, placeholder, multiline }) => (
  <div style={{ marginBottom: 14 }}>
    <label style={{ display: "block", fontSize: 11, fontWeight: 900, letterSpacing: 1.6, textTransform: "uppercase", color: "#555", marginBottom: 6, fontFamily: FONT }}>{label}</label>
    {multiline
      ? <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={3} style={{ width: "100%", border: "2px solid #000", padding: "9px 10px", fontFamily: FONT, fontWeight: 600, fontSize: 13, outline: "none", resize: "vertical", boxSizing: "border-box" }} />
      : <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} style={{ width: "100%", border: "2px solid #000", padding: "9px 10px", fontFamily: FONT, fontWeight: 600, fontSize: 13, outline: "none", boxSizing: "border-box" }} />
    }
  </div>
);

export const UploadSection = ({ label, hint, fileId, fileRef, uploading, onChange, onTemplate, result, extraButtons }) => (
  <div style={{ border: "3px solid #000", background: "#faf7f2", padding: 18, marginBottom: 20 }}>
    <p style={{ margin: "0 0 6px", fontSize: 13, fontWeight: 900, letterSpacing: 1.4, textTransform: "uppercase", color: "#555" }}>{label}</p>
    <p style={{ margin: "0 0 14px", fontSize: 14, fontWeight: 600, color: "#4f4f4f", lineHeight: 1.5 }} dangerouslySetInnerHTML={{ __html: hint }} />
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
      <input ref={fileRef} type="file" accept=".xlsx,.xls" onChange={onChange} style={{ display: "none" }} id={fileId} />
      <label htmlFor={fileId} onMouseEnter={bH} onMouseLeave={bL} onMouseDown={bD} onMouseUp={bU}
        style={{ border: "3px solid #000", background: uploading ? "#eee" : "#ffe500", boxShadow: "4px 4px 0 #000", padding: "10px 20px", fontWeight: 900, cursor: uploading ? "not-allowed" : "pointer", fontSize: 14, display: "inline-block", fontFamily: FONT, transition: "transform 0.08s, box-shadow 0.08s" }}>
        {uploading ? "Đang xử lý..." : "Chọn file Excel"}
      </label>
      <button onClick={onTemplate} onMouseEnter={bH} onMouseLeave={bL} onMouseDown={bD} onMouseUp={bU}
        style={{ border: "3px solid #000", background: "#fff", boxShadow: "4px 4px 0 #000", padding: "10px 16px", fontWeight: 800, cursor: "pointer", fontSize: 13, fontFamily: FONT, transition: "transform 0.08s, box-shadow 0.08s" }}>
        Tải mẫu Excel
      </button>
      {extraButtons}
    </div>
    <UploadResult result={result} />
  </div>
);