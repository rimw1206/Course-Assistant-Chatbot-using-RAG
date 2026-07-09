import { FONT, dlXLSX, dH, dL, dD, dU } from "../utils/adminConstants";
import { UploadSection, RoleBadge } from "./adminAtoms";

const WhitelistTab = ({
  wlFileRef, wlUploading, wlResult, handleWlUpload,
  search, setSearch, roleFilter, setRoleFilter,
  loading, whitelist, handleDeleteWl,
}) => (
  <>
    <div style={{ borderBottom: "3px solid #000", padding: 20, background: "#faf7f2" }}>
      <UploadSection
        label="Upload danh sách từ Excel"
        hint="2 cột: <code style='background:#f0ebe0;padding:1px 5px'>email</code> &nbsp;<code style='background:#f0ebe0;padding:1px 5px'>role</code> (student / teacher)"
        fileId="wl-upload" fileRef={wlFileRef} uploading={wlUploading} onChange={handleWlUpload}
        onTemplate={() => dlXLSX([["email", "role"], ["sinhvien01@student.hcmus.edu.vn", "student"], ["giangvien01@hcmus.edu.vn", "teacher"]], "whitelist_mau.xlsx", "Whitelist")}
        result={wlResult}
      />
    </div>
    <div style={{ padding: "12px 16px", borderBottom: "3px solid #000", display: "flex", gap: 10, flexWrap: "wrap" }}>
      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm theo email..."
        style={{ border: "2px solid #000", padding: "7px 10px", fontFamily: FONT, fontWeight: 600, fontSize: 13, outline: "none", width: 240, background: "#fff" }} />
      <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} style={{ border: "2px solid #000", padding: "7px 10px", fontFamily: FONT, fontWeight: 700, fontSize: 13, background: "#fff", cursor: "pointer" }}>
        <option value="">Tất cả role</option>
        <option value="student">Sinh viên</option>
        <option value="teacher">Giảng viên</option>
      </select>
    </div>
    <div style={{ overflowX: "auto" }}>
      {loading
        ? <div style={{ padding: 32, textAlign: "center", fontWeight: 700, color: "#888" }}>Đang tải...</div>
        : whitelist.length === 0
          ? <p style={{ padding: 24, textAlign: "center", color: "#888", fontWeight: 600 }}>Chưa có dữ liệu.</p>
          : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12, padding: 12 }}>
            {whitelist.map((item) => (
              <div key={item._id} style={{ border: "2px solid #000", background: "#fff", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ flex: 1 }}>
                    <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 4 }}>Email</p>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: 13, wordBreak: "break-all" }}>{item.email}</p>
                  </div>
                  <button onClick={() => handleDeleteWl(item._id)} onMouseEnter={dH} onMouseLeave={dL} onMouseDown={dD} onMouseUp={dU}
                    style={{ border: "2px solid #c00", background: "#fff0f0", color: "#900", boxShadow: "4px 4px 0 #8b0000", padding: "4px 10px", fontWeight: 800, cursor: "pointer", fontSize: 11, flexShrink: 0, transition: "transform 0.08s, box-shadow 0.08s" }}>
                    Xoá
                  </button>
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 4 }}>Role</p>
                  <RoleBadge role={item.role} />
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 4 }}>Thêm bởi</p>
                  <p style={{ margin: 0, color: "#666", fontWeight: 600, fontSize: 13 }}>{item.addedBy}</p>
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 4 }}>Ngày thêm</p>
                  <p style={{ margin: 0, color: "#666", fontWeight: 600, fontSize: 13 }}>{new Date(item.createdAt).toLocaleDateString("vi-VN")}</p>
                </div>
              </div>
            ))}
          </div>
      }
    </div>
  </>
);

export default WhitelistTab;