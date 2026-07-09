import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const FONT = "'Bricolage Grotesque', system-ui, Arial, sans-serif";
const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const TEMP_BYPASS_ROLES = ["student", "teacher"];

const Dashboard = () => {
  const navigate = useNavigate();
  const previewRole = (new URLSearchParams(window.location.search).get("previewRole") || "").toLowerCase();
  const isPreviewRoleValid = TEMP_BYPASS_ROLES.includes(previewRole);

  const [role, setRole] = useState(() => (isPreviewRoleValid ? previewRole : null));
  const [user, setUser] = useState(() => (
    isPreviewRoleValid
      ? { name: previewRole === "teacher" ? "Giảng viên Demo" : "Sinh viên Demo", avatar: "" }
      : null
  ));
  const [isTempBypass] = useState(() => isPreviewRoleValid);

  // ── THAY ĐỔI DUY NHẤT: subjects lấy từ API thay vì mock ──
  const [subjects, setSubjects] = useState([]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      if (isPreviewRoleValid) return;
      navigate("/login");
      return;
    }

    fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then(({ user }) => {
        if (!user) { navigate("/login"); return; }
        setUser(user);
        setRole(user.role);

        // Fetch classes từ API
        return fetch(`${API}/my/classes`, {
          headers: { Authorization: `Bearer ${token}` },
        });
      })
      .then((r) => r?.json())
      .then((data) => {
        if (!data?.classes) return;

        // Map về đúng field names mà JSX gốc dùng
        const mapped = data.classes.map((cls) =>
          data.role === "teacher"
            ? {
                id:        cls.id,
                code:      cls.courseCode,
                name:      cls.courseName,
                classCode: cls.classCode,
                classRawName: cls.className || "",
                className: `Lớp ${cls.classCode}${cls.semester ? " · " + cls.semester : ""}`,
                students:  cls.studentCount,
              }
            : {
                id:      cls.id,
                code:    cls.courseCode,
                name:    cls.courseName,
                classCode: cls.classCode,
                classRawName: cls.className || "",
                className: `Lớp ${cls.classCode}${cls.semester ? " · " + cls.semester : ""}`,
                teacher: cls.teacherName,
              }
        );
        setSubjects(mapped);
      })
      .catch(() => navigate("/login"));
  }, [isPreviewRoleValid, navigate]);

  if (!role) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", fontFamily: FONT, fontWeight: 700 }}>
      Đang tải...
    </div>
  );

  const openWorkspace = (subject) => {
    const targetPath = role === "teacher" ? "/teacher-chat" : "/student-chat";
    const subjectQuery = new URLSearchParams({
      subjectId: subject.id,
      subjectName: subject.name,
      subjectCode: subject.code,
      classCode: subject.classCode || "",
      className: subject.classRawName || "",
    });
    navigate(`${targetPath}?${subjectQuery.toString()}`);
  };

  const logout = () => {
    localStorage.removeItem("token");
    if (isTempBypass) {
      navigate("/dashboard");
      return;
    }
    navigate("/login");
  };

  const logoutHover = (e) => {
    e.currentTarget.style.transform = "translate(2px,2px)";
    e.currentTarget.style.boxShadow = "2px 2px 0 #000";
  };
  const logoutLeave = (e) => {
    e.currentTarget.style.transform = "translate(0,0)";
    e.currentTarget.style.boxShadow = "4px 4px 0 #000";
  };
  const logoutDown = (e) => {
    e.currentTarget.style.transform = "translate(3px,3px)";
    e.currentTarget.style.boxShadow = "1px 1px 0 #000";
  };
  const logoutUp = (e) => {
    e.currentTarget.style.transform = "translate(2px,2px)";
    e.currentTarget.style.boxShadow = "2px 2px 0 #000";
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f5f0e8",
        backgroundImage: "radial-gradient(circle, #00000018 1px, transparent 1px)",
        backgroundSize: "20px 20px",
        fontFamily: FONT,
        padding: "24px min(5vw, 48px)",
      }}
    >
      {/* Header */}
      <div
        style={{
          border: "3px solid #000",
          boxShadow: "8px 8px 0 #000",
          background: "#ffe500",
          padding: "16px 18px",
          display: "flex",
          gap: 12,
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <div>
          <p style={{ margin: 0, fontSize: 12, fontWeight: 900, letterSpacing: 1.6, textTransform: "uppercase" }}>
            Màn hình chính
          </p>
          {isTempBypass && (
            <p style={{ margin: "6px 0 0", fontSize: 11, fontWeight: 900, color: "#c00", letterSpacing: 1.2, textTransform: "uppercase" }}>
              Chế độ tạm để chỉnh giao diện
            </p>
          )}
          <h1 style={{ margin: "6px 0 0", fontSize: "clamp(24px, 4vw, 34px)", fontWeight: 900, textTransform: "uppercase" }}>
            {role === "teacher" ? "Bảng môn học giảng viên" : "Bảng môn học sinh viên"}
          </h1>
        </div>

        {/* User info + logout */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {user?.avatar && (
            <img src={user.avatar} alt="" style={{ width: 36, height: 36, borderRadius: "50%", border: "2px solid #000" }} />
          )}
          <div>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 800 }}>{user?.name}</p>
            <p style={{ margin: 0, fontSize: 11, color: "#555", fontWeight: 600 }}>
              {role === "teacher" ? "Giảng viên" : "Sinh viên"}
            </p>
          </div>
          <button
            onClick={logout}
            onMouseEnter={logoutHover}
            onMouseLeave={logoutLeave}
            onMouseDown={logoutDown}
            onMouseUp={logoutUp}
            style={{
              border: "2px solid #000",
              background: "#fff",
              padding: "6px 12px",
              fontWeight: 800,
              cursor: "pointer",
              fontSize: 12,
              textTransform: "uppercase",
              boxShadow: "4px 4px 0 #000",
              transition: "transform 0.08s ease, box-shadow 0.08s ease",
            }}
          >
            Đăng xuất
          </button>
        </div>
      </div>

      {/* Subject cards */}
      <div
        style={{
          marginTop: 18,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 16,
        }}
      >
        {subjects.length === 0 && !isTempBypass ? (
          <div style={{ gridColumn: "1 / -1", border: "3px solid #000", background: "#fff", boxShadow: "6px 6px 0 #000", padding: 48, textAlign: "center" }}>
            <p style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#888" }}>
              {role === "teacher" ? "Bạn chưa được phân công lớp nào." : "Bạn chưa được đăng ký lớp nào."}
            </p>
            <p style={{ margin: "8px 0 0", fontSize: 13, color: "#aaa", fontWeight: 600 }}>
              Liên hệ admin để được thêm vào lớp học.
            </p>
          </div>
        ) : (
          subjects.map((subject) => (
            <button
              key={subject.id}
              onClick={() => openWorkspace(subject)}
              style={{
                textAlign: "left",
                border: "3px solid #000",
                background: "#fff",
                boxShadow: "7px 7px 0 #000",
                padding: 16,
                cursor: "pointer",
                transition: "transform 0.15s ease, box-shadow 0.15s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translate(3px,3px)";
                e.currentTarget.style.boxShadow = "4px 4px 0 #000";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translate(0,0)";
                e.currentTarget.style.boxShadow = "7px 7px 0 #000";
              }}
            >
              <div
                style={{
                  display: "inline-block",
                  border: "2px solid #000",
                  background: "#ffe500",
                  padding: "2px 8px",
                  fontSize: 12,
                  fontWeight: 900,
                  letterSpacing: 1.1,
                  textTransform: "uppercase",
                }}
              >
                {subject.code}
              </div>

              <h2 style={{ margin: "10px 0 6px", fontSize: 22, fontWeight: 900, lineHeight: 1.2 }}>{subject.name}</h2>

              {role === "teacher" ? (
                <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "#444" }}>
                  {subject.className} · {subject.students} sinh viên
                </p>
              ) : (
                <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "#444" }}>
                  Giảng viên: {subject.teacher} 
                </p>
              )}

              <p style={{ margin: "14px 0 0", fontSize: 13, fontWeight: 900, textTransform: "uppercase", letterSpacing: 1 }}>
                Vào không gian học tập
              </p>
            </button>
          ))
        )}
      </div>
    </div>
  );
};

export default Dashboard;