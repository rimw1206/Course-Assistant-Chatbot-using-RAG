import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";
import { FONT, API, authH, saveNav, loadNav, bH, bL, bD, bU, dH, dL, dD, dU } from "../utils/adminConstants";
import { StatCard, Modal, ErrorBanner, Field } from "../components/adminAtoms";
import { useAdminData } from "../utils/useAdminData";
import WhitelistTab from "../components/WhitelistTab";
import UsersTab from "../components/UsersTab";
import CoursesTab from "../components/CoursesTab";

const AdminDashboard = () => {
  const navigate = useNavigate();
  const _nav = loadNav();

  const [adminUser, setAdminUser] = useState(null);
  const [tab, setTab] = useState(_nav.tab || "whitelist");
  const [courseLevel, setCourseLevel] = useState(_nav.courseLevel || "list");
  const [classDetailTab, setClassDetailTab] = useState(_nav.classDetailTab || "members");

  const data = useAdminData();

  // ── auth ──────────────────────────────────────────────────────
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) { navigate("/login"); return; }
    fetch(`${API}/auth/me`, { headers: authH() }).then(r => r.json()).then(({ user }) => {
      if (!user || user.role !== "admin") { localStorage.removeItem("token"); navigate("/login?error=not_admin"); }
      else setAdminUser(user);
    }).catch(() => navigate("/login"));
  }, [navigate]);

  // ── fetch on tab / auth change ─────────────────────────────────
  useEffect(() => { if (adminUser) data.fetchStats(); }, [adminUser]);
  useEffect(() => {
    if (!adminUser) return;
    if (tab === "whitelist") data.fetchWhitelist();
    else if (tab === "users") data.fetchUsers();
    else if (tab === "courses") data.fetchCourses();
  }, [tab, adminUser, data.search, data.roleFilter, data.courseSearch]);

  // ── restore nav state after reload ────────────────────────────
  useEffect(() => {
    if (!adminUser) return;
    if (courseLevel === "classes" && data.selectedCourse) data.fetchClasses(data.selectedCourse._id);
    if (courseLevel === "members" && data.selectedClass) {
      data.fetchClasses(data.selectedCourse?._id);
      data.fetchMembers(data.selectedClass._id);
      data.fetchDocuments(data.selectedClass._id);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminUser]);

  // ── persist nav ────────────────────────────────────────────────
  useEffect(() => {
    saveNav({ tab, courseLevel, selectedCourse: data.selectedCourse, selectedClass: data.selectedClass, memberTab: data.memberTab, classDetailTab });
  }, [tab, courseLevel, data.selectedCourse, data.selectedClass, data.memberTab, classDetailTab]);

  if (!adminUser) return null;

  return (
    <div style={{ minHeight: "100vh", background: "#f5f0e8", backgroundImage: "radial-gradient(circle, #00000018 1px, transparent 1px)", backgroundSize: "20px 20px", fontFamily: FONT, padding: "20px min(4vw,40px)" }}>

      {/* TOPBAR */}
      <div style={{ border: "3px solid #000", background: "#000", color: "#ffe500", boxShadow: "8px 8px 0 #ffe500", padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
        <div>
          <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 2, textTransform: "uppercase", color: "#ffe50099" }}>IntelliTutor · Admin Portal</p>
          <h1 style={{ margin: "4px 0 0", fontSize: "clamp(18px,4vw,26px)", fontWeight: 900, textTransform: "uppercase" }}>Quản lý hệ thống</h1>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: "#ffe500cc" }}>{adminUser.email}</span>
          <button onClick={() => { localStorage.removeItem("token"); localStorage.removeItem("adminNav"); navigate("/login"); }}
            onMouseEnter={e => { e.currentTarget.style.transform = "translate(2px,2px)"; e.currentTarget.style.boxShadow = "2px 2px 0 #ffe500"; }}
            onMouseLeave={e => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "3px 3px 0 #ffe500"; }}
            onMouseDown={e => { e.currentTarget.style.transform = "translate(3px,3px)"; e.currentTarget.style.boxShadow = "1px 1px 0 #ffe500"; }}
            onMouseUp={e => { e.currentTarget.style.transform = "translate(2px,2px)"; e.currentTarget.style.boxShadow = "2px 2px 0 #ffe500"; }}
            style={{ border: "2px solid #ffe500", background: "transparent", color: "#ffe500", padding: "6px 14px", fontWeight: 800, cursor: "pointer", fontSize: 12, textTransform: "uppercase", boxShadow: "3px 3px 0 #ffe500", transition: "transform 0.08s, box-shadow 0.08s" }}>
            Đăng xuất
          </button>
        </div>
      </div>

      {/* STATS */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 20 }}>
        <StatCard label="Whitelist"    value={data.stats?.totalWhitelist}  color="#ffe500" />
        <StatCard label="Sinh viên"    value={data.stats?.students}        color="#9ef0ff" />
        <StatCard label="Giảng viên"   value={data.stats?.teachers}        color="#b8ff9f" />
        <StatCard label="Đã đăng nhập" value={data.stats?.registeredUsers} color="#fff" />
        <StatCard label="Môn học"      value={data.stats?.totalCourses}    color="#ffcfef" />
        <StatCard label="Lớp học"      value={data.stats?.totalClasses}    color="#ffd9a0" />
      </div>

      {/* MAIN */}
      <div style={{ border: "3px solid #000", background: "#fff", boxShadow: "6px 6px 0 #000" }}>
        {/* TABS */}
        <div style={{ display: "flex", borderBottom: "3px solid #000" }}>
          {[["whitelist", "Whitelist"], ["users", "Đã đăng nhập"], ["courses", "Môn & Lớp học"]].map(([k, l]) => (
            <button key={k} onClick={() => { setTab(k); data.setSearch(""); data.setRoleFilter(""); if (k === "courses") { setCourseLevel("list"); data.setSelectedCourse(null); data.setSelectedClass(null); } }}
              style={{ border: "none", borderRight: "3px solid #000", background: tab === k ? "#ffe500" : "#f5f0e8", padding: "10px 20px", fontWeight: 900, cursor: "pointer", fontSize: 13, textTransform: "uppercase", letterSpacing: 0.5, fontFamily: FONT }}>
              {l}
            </button>
          ))}
          <div style={{ flex: 1 }} />
        </div>

        {tab === "whitelist" && <WhitelistTab {...data} />}
        {tab === "users" && <UsersTab {...data} />}
        {tab === "courses" && (
          <CoursesTab
            {...data}
            courseLevel={courseLevel} setCourseLevel={setCourseLevel}
            classDetailTab={classDetailTab} setClassDetailTab={setClassDetailTab}
          />
        )}
      </div>

      {/* MODALS */}
      {data.showCreateCourse && (
        <Modal title="Tạo môn học mới" onClose={() => data.setShowCreateCourse(false)}>
          {data.createCourseErr && <ErrorBanner msg={data.createCourseErr} />}
          <Field label="Mã môn học *" value={data.newCourse.code} onChange={v => data.setNewCourse(p => ({ ...p, code: v.toUpperCase() }))} placeholder="VD: IT001" />
          <Field label="Tên môn học *" value={data.newCourse.name} onChange={v => data.setNewCourse(p => ({ ...p, name: v }))} placeholder="VD: Nhập môn lập trình" />
          <Field label="Mô tả (tuỳ chọn)" value={data.newCourse.description} onChange={v => data.setNewCourse(p => ({ ...p, description: v }))} placeholder="Mô tả ngắn..." multiline />
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 20 }}>
            <button onClick={() => data.setShowCreateCourse(false)} style={{ border: "2px solid #000", background: "#fff", padding: "9px 18px", fontWeight: 800, cursor: "pointer", fontFamily: FONT }}>Hủy</button>
            <button onClick={() => data.handleCreateCourse()} disabled={data.creatingCourse} onMouseEnter={bH} onMouseLeave={bL} onMouseDown={bD} onMouseUp={bU}
              style={{ border: "3px solid #000", background: data.creatingCourse ? "#eee" : "#ffe500", boxShadow: "4px 4px 0 #000", padding: "9px 22px", fontWeight: 900, cursor: data.creatingCourse ? "not-allowed" : "pointer", fontSize: 14, fontFamily: FONT, transition: "transform 0.08s, box-shadow 0.08s" }}>
              {data.creatingCourse ? "Đang tạo..." : "Tạo môn học"}
            </button>
          </div>
        </Modal>
      )}

      {data.showCreateClass && (
        <Modal title={`Tạo lớp — ${data.selectedCourse?.code}`} onClose={() => data.setShowCreateClass(false)}>
          {data.createClassErr && <ErrorBanner msg={data.createClassErr} />}
          <Field label="Mã lớp *" value={data.newClass.code} onChange={v => data.setNewClass(p => ({ ...p, code: v.toUpperCase() }))} placeholder="VD: N01, N02" />
          <Field label="Tên lớp (tuỳ chọn)" value={data.newClass.name} onChange={v => data.setNewClass(p => ({ ...p, name: v }))} placeholder="VD: Lớp N01 - Thứ 2 tiết 1-3" />
          <Field label="Học kỳ (tuỳ chọn)" value={data.newClass.semester} onChange={v => data.setNewClass(p => ({ ...p, semester: v }))} placeholder="VD: HK1-2025" />
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 20 }}>
            <button onClick={() => data.setShowCreateClass(false)} style={{ border: "2px solid #000", background: "#fff", padding: "9px 18px", fontWeight: 800, cursor: "pointer", fontFamily: FONT }}>Hủy</button>
            <button onClick={() => data.handleCreateClass(data.selectedCourse)} disabled={data.creatingClass} onMouseEnter={bH} onMouseLeave={bL} onMouseDown={bD} onMouseUp={bU}
              style={{ border: "3px solid #000", background: data.creatingClass ? "#eee" : "#ffe500", boxShadow: "4px 4px 0 #000", padding: "9px 22px", fontWeight: 900, cursor: data.creatingClass ? "not-allowed" : "pointer", fontSize: 14, fontFamily: FONT, transition: "transform 0.08s, box-shadow 0.08s" }}>
              {data.creatingClass ? "Đang tạo..." : "Tạo lớp"}
            </button>
          </div>
        </Modal>
      )}

      {data.removingMember && (
        <Modal title="Xác nhận xoá thành viên" onClose={() => data.setRemovingMember(null)}>
          <p style={{ margin: "0 0 20px", fontSize: 13, color: "#555", fontWeight: 600, lineHeight: 1.5 }}>
            Xoá <strong>{data.removingMember.name}</strong> ({data.removingMember.role === "teacher" ? "Giảng viên" : "Sinh viên"}) khỏi lớp <strong>{data.selectedClass?.code}</strong>?
          </p>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button onClick={() => data.setRemovingMember(null)} onMouseEnter={bH} onMouseLeave={bL} onMouseDown={bD} onMouseUp={bU}
              style={{ border: "2px solid #000", background: "#fff", padding: "9px 16px", fontWeight: 800, cursor: "pointer", fontFamily: FONT, boxShadow: "3px 3px 0 #000", transition: "transform 0.08s, box-shadow 0.08s" }}>Hủy</button>
            <button onClick={() => { data.handleRemoveMember(data.removingMember, data.selectedClass, data.selectedCourse); data.setRemovingMember(null); }}
              onMouseEnter={dH} onMouseLeave={dL} onMouseDown={dD} onMouseUp={dU}
              style={{ border: "2px solid #c00", background: "#ffd5d5", color: "#8b0000", boxShadow: "4px 4px 0 #8b0000", padding: "9px 16px", fontWeight: 800, cursor: "pointer", fontFamily: FONT, transition: "transform 0.08s, box-shadow 0.08s" }}>
              Xác nhận xoá
            </button>
          </div>
        </Modal>
      )}

      {data.confirmDialog && (
        <Modal title={data.confirmDialog.title} onClose={() => { if (!data.confirmLoading) data.setConfirmDialog(null); }}>
          <p style={{ margin: "0 0 20px", fontSize: 13, color: "#555", fontWeight: 600, lineHeight: 1.5 }}>{data.confirmDialog.message}</p>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button onClick={() => data.setConfirmDialog(null)} disabled={data.confirmLoading} onMouseEnter={bH} onMouseLeave={bL} onMouseDown={bD} onMouseUp={bU}
              style={{ border: "2px solid #000", background: "#fff", padding: "9px 16px", fontWeight: 800, cursor: data.confirmLoading ? "not-allowed" : "pointer", fontFamily: FONT, opacity: data.confirmLoading ? 0.6 : 1, boxShadow: "3px 3px 0 #000", transition: "transform 0.08s, box-shadow 0.08s" }}>
              Hủy
            </button>
            <button onClick={() => data.handleConfirmDelete(data.setSelectedCourse, data.setSelectedClass, setCourseLevel)}
              disabled={data.confirmLoading} onMouseEnter={dH} onMouseLeave={dL} onMouseDown={dD} onMouseUp={dU}
              style={{ border: "2px solid #c00", background: data.confirmLoading ? "#ffecec" : "#ffd5d5", color: "#8b0000", boxShadow: "4px 4px 0 #8b0000", padding: "9px 16px", fontWeight: 800, cursor: data.confirmLoading ? "not-allowed" : "pointer", fontFamily: FONT, transition: "transform 0.08s, box-shadow 0.08s" }}>
              {data.confirmLoading ? "Đang xoá..." : "Xác nhận xoá"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default AdminDashboard;