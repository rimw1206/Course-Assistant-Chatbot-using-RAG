import { FONT } from "../utils/adminConstants";
import { RoleBadge } from "./adminAtoms";

const UsersTab = ({ search, setSearch, roleFilter, setRoleFilter, loading, users }) => (
  <>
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
        : users.length === 0
          ? <p style={{ padding: 24, textAlign: "center", color: "#888", fontWeight: 600 }}>Chưa có user nào đăng nhập.</p>
          : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12, padding: 12 }}>
            {users.map((u) => (
              <div key={u._id} style={{ border: "2px solid #000", background: "#fff", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                <div>
                  <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 4 }}>Tên</p>
                  <p style={{ margin: 0, fontWeight: 700, fontSize: 13 }}>{u.name}</p>
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 4 }}>Email</p>
                  <p style={{ margin: 0, color: "#444", fontWeight: 600, fontSize: 13, wordBreak: "break-all" }}>{u.email}</p>
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 4 }}>Role</p>
                  <RoleBadge role={u.role} />
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 4 }}>Lần đầu đăng nhập</p>
                  <p style={{ margin: 0, color: "#666", fontWeight: 600, fontSize: 13 }}>{new Date(u.createdAt).toLocaleDateString("vi-VN")}</p>
                </div>
              </div>
            ))}
          </div>
      }
    </div>
  </>
);

export default UsersTab;