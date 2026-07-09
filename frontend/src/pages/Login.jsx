import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";

const FONT = "'Bricolage Grotesque', system-ui, Arial, sans-serif";
const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const GoogleIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);

const Login = () => {
  const navigate = useNavigate();
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.innerWidth < 960;
  });
  const [ready, setReady] = useState(false);
  const error = new URLSearchParams(window.location.search).get("error");

  const errorMessages = {
    not_admin: "Tài khoản này không có quyền truy cập khu vực Admin.",
    not_in_whitelist: "Email của bạn chưa được cấp quyền truy cập. Vui lòng liên hệ giảng viên hoặc admin.",
    no_email: "Không lấy được email từ tài khoản Google.",
    server_error: "Lỗi server, vui lòng thử lại sau.",
    auth_failed: "Đăng nhập thất bại, vui lòng thử lại.",
  };

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 960);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 80);
    return () => window.clearTimeout(timer);
  }, []);

  const enterMotion = (delay = 0, x = 0) => ({
    opacity: ready ? 1 : 0,
    transform: ready ? "translate(0, 0)" : `translate(${x}px, 24px)`,
    transition: `opacity 620ms ease ${delay}ms, transform 620ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms`,
  });

  const handleGoogleLogin = () => {
    window.location.href = `${API}/auth/google`;
  };

  const btnHover = (e) => {
    e.currentTarget.style.transform = "translate(-3px,-3px)";
    e.currentTarget.style.boxShadow = "8px 8px 0 #000";
  };
  const btnLeave = (e) => {
    e.currentTarget.style.transform = "translate(0,0)";
    e.currentTarget.style.boxShadow = "5px 5px 0 #000";
  };
  const btnDown = (e) => {
    e.currentTarget.style.transform = "translate(3px,3px)";
    e.currentTarget.style.boxShadow = "2px 2px 0 #000";
  };
  const btnUp = (e) => {
    e.currentTarget.style.transform = "translate(-3px,-3px)";
    e.currentTarget.style.boxShadow = "8px 8px 0 #000";
  };

  const backHover = (e) => {
    e.currentTarget.style.color = "#000";
    e.currentTarget.style.backgroundColor = "#FFE500";
    e.currentTarget.style.transform = "translate(-2px,-2px)";
    e.currentTarget.style.boxShadow = "4px 4px 0 #000";
  };
  const backLeave = (e) => {
    e.currentTarget.style.color = "#888";
    e.currentTarget.style.backgroundColor = "transparent";
    e.currentTarget.style.transform = "translate(0,0)";
    e.currentTarget.style.boxShadow = "none";
  };

  return (
    <div
      style={{
        minHeight: isMobile ? "auto" : "100vh",
        width: "100%",
        display: "flex",
        flexDirection: isMobile ? "column" : "row",
        fontFamily: FONT,
        backgroundColor: "#F5F0E8",
        overflow: "hidden",
      }}
    >
      <style>{`
        @keyframes loginFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
        @keyframes loginFloatAlt {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(10px); }
        }
        @keyframes patternDrift {
          0% { background-position: 0 0; }
          100% { background-position: 22px 22px; }
        }
        @keyframes logoPulse {
          0%, 100% { box-shadow: 0 0 0 #000; }
          50% { box-shadow: 4px 4px 0 #000; }
        }
      `}</style>

      <div
        style={{
          order: isMobile ? 2 : 1,
          flex: isMobile ? "none" : 1,
          width: isMobile ? "100%" : "auto",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#FFE500",
          borderRight: isMobile ? "none" : "3px solid #000",
          borderTop: isMobile ? "3px solid #000" : "none",
          padding: isMobile ? "34px 24px" : "48px 52px",
          position: "relative",
          overflow: "hidden",
          minHeight: isMobile ? "520px" : "100vh",
          boxSizing: "border-box",
          ...enterMotion(0, -28),
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: "radial-gradient(circle, #00000020 1.5px, transparent 1.5px)",
            backgroundSize: "24px 24px",
            pointerEvents: "none",
            animation: "patternDrift 16s linear infinite",
          }}
        />

        <div
          style={{
            position: "absolute",
            width: isMobile ? "320px" : "420px",
            height: isMobile ? "320px" : "420px",
            borderRadius: "50%",
            border: "3px solid #000",
            bottom: isMobile ? "-120px" : "-80px",
            right: isMobile ? "-120px" : "-100px",
            opacity: 0.15,
            pointerEvents: "none",
            animation: "loginFloat 4s ease-in-out infinite",
          }}
        />
        <div
          style={{
            position: "absolute",
            width: isMobile ? "160px" : "220px",
            height: isMobile ? "160px" : "220px",
            borderRadius: "50%",
            border: "3px solid #000",
            top: isMobile ? "18px" : "60px",
            right: isMobile ? "8px" : "30px",
            opacity: 0.1,
            pointerEvents: "none",
            animation: "loginFloatAlt 4.5s ease-in-out infinite",
          }}
        />

        <div style={{ position: "relative", zIndex: 1 }}>
          <button
            onClick={() => navigate("/")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: 0,
              fontFamily: FONT,
            }}
          >
            <div
              style={{
                width: "42px",
                height: "42px",
                backgroundColor: "#000",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "20px",
                animation: "logoPulse 2.8s ease-in-out infinite",
              }}
            >
              🎓
            </div>
            <span style={{ fontWeight: 900, fontSize: "18px", color: "#000", letterSpacing: "-0.5px" }}>
              IntelliTutor
            </span>
          </button>
        </div>

        <div
          style={{
            position: "relative",
            zIndex: 1,
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            ...enterMotion(120, -22),
          }}
        >
          <div
            style={{
              display: "inline-block",
              alignSelf: "flex-start",
              backgroundColor: "#000",
              color: "#FFE500",
              border: "3px solid #000",
              padding: "4px 14px",
              fontSize: "11px",
              fontWeight: 900,
              letterSpacing: "2.5px",
              textTransform: "uppercase",
              marginBottom: "28px",
            }}
          >
            AI · RAG · Gemini
          </div>

          <h2
            style={{
              fontSize: isMobile ? "clamp(40px, 12vw, 58px)" : "clamp(48px, 5.5vw, 76px)",
              fontWeight: 900,
              lineHeight: 1.08,
              letterSpacing: "-3px",
              textTransform: "uppercase",
              color: "#000",
              margin: "0 0 26px",
            }}
          >
            Học nhàn hơn,
            <br />
            <span
              style={{
                display: "inline-block",
                backgroundColor: "#000",
                color: "#FFE500",
                lineHeight: 1.5,
                padding: "3px 12px 5px",
                marginTop: "3px",
              }}
            >
              hiểu sâu hơn.
            </span>
          </h2>

          <p
            style={{
              fontSize: "16px",
              fontWeight: 700,
              color: "#000",
              borderLeft: "4px solid #000",
              paddingLeft: "14px",
              lineHeight: 1.7,
              maxWidth: "340px",
              margin: 0,
            }}
          >
            Gia sư AI <br />
            Thức cùng bạn 24/7.
          </p>
        </div>
      </div>

      <div
        style={{
          order: isMobile ? 1 : 2,
          width: isMobile ? "100%" : "460px",
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#F5F0E8",
          backgroundImage: "radial-gradient(circle, #00000015 1px, transparent 1px)",
          backgroundSize: "22px 22px",
          padding: isMobile ? "28px 18px 24px" : "48px 40px",
          boxSizing: "border-box",
          minHeight: isMobile ? "auto" : "100vh",
          animation: "patternDrift 18s linear infinite",
          ...enterMotion(80, 28),
        }}
      >
        <div
          style={{
            backgroundColor: "#fff",
            border: "3px solid #000",
            boxShadow: "10px 10px 0 #000",
            padding: isMobile ? "36px 20px 26px" : "48px 40px 40px",
            width: "100%",
            maxWidth: isMobile ? "520px" : "380px",
            position: "relative",
            boxSizing: "border-box",
            ...enterMotion(180, 22),
          }}
        >
          <div
            style={{
              position: "absolute",
              top: "-18px",
              left: "20px",
              backgroundColor: "#FFE500",
              border: "3px solid #000",
              padding: "4px 14px",
              fontSize: "11px",
              fontWeight: 900,
              letterSpacing: "2px",
              textTransform: "uppercase",
              color: "#000",
            }}
          >
            Chào mừng
          </div>

          <div
            style={{
              width: "56px",
              height: "56px",
              backgroundColor: "#FFE500",
              border: "3px solid #000",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "24px",
              marginBottom: "20px",
              boxShadow: "4px 4px 0 #000",
              userSelect: "none",
            }}
          >
            🎓
          </div>

          <h1
            style={{
              fontSize: "28px",
              fontWeight: 900,
              color: "#000",
              margin: "0 0 6px",
              letterSpacing: "-1px",
              lineHeight: 1.05,
              textTransform: "uppercase",
            }}
          >
            Đăng nhập
          </h1>

          <p
            style={{
              fontSize: "13px",
              color: "#555",
              margin: "0 0 20px",
              fontWeight: 600,
              lineHeight: 1.5,
            }}
          >
            Dùng tài khoản Google để bắt đầu ngay.
          </p>

          {error && (
            <div
              style={{
                border: "2px solid #c00",
                background: "#fff0f0",
                padding: "10px 12px",
                marginBottom: 18,
                fontSize: 13,
                fontWeight: 700,
                color: "#900",
                lineHeight: 1.45,
                ...enterMotion(280, 0),
              }}
            >
              ⚠️ {errorMessages[error] || "Đăng nhập thất bại."}
            </div>
          )}

          <p
            style={{
              fontSize: "10px",
              fontWeight: 900,
              letterSpacing: "2.5px",
              textTransform: "uppercase",
              color: "#999",
              margin: "0 0 12px",
            }}
          >
            Tiếp tục với
          </p>

          <button
            onClick={handleGoogleLogin}
            onMouseEnter={btnHover}
            onMouseLeave={btnLeave}
            onMouseDown={btnDown}
            onMouseUp={btnUp}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "12px",
              padding: "15px 20px",
              backgroundColor: "#fff",
              color: "#000",
              border: "3px solid #000",
              boxShadow: "5px 5px 0 #000",
              fontSize: "15px",
              fontWeight: 900,
              letterSpacing: "0.3px",
              cursor: "pointer",
              transition: "transform 0.08s ease, box-shadow 0.08s ease",
              boxSizing: "border-box",
              borderRadius: 0,
              fontFamily: FONT,
            }}
          >
            <GoogleIcon />
            Google
          </button>

          {/* ── DEMO LOGIN PANEL ── */}
          <div style={{ marginTop: "24px", paddingTop: "20px", borderTop: "2px dashed #000", ...enterMotion(300, 0) }}>
            <p style={{
              backgroundColor: "#FF3B3B", color: "#fff",
              border: "2px solid #000", padding: "2px 8px",
              fontSize: "10px", fontWeight: 900, letterSpacing: "1px",
              textTransform: "uppercase", display: "inline-block", margin: "0 0 12px 0",
            }}>Chấm điểm nhanh</p>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {[
                { role: "admin", label: "Test vai trò Quản trị viên", color: "#FFE500" },
                { role: "teacher", label: "Test vai trò Giảng viên", color: "#B8FF9F" },
                { role: "student", label: "Test vai trò Sinh viên", color: "#9EF0FF" },
              ].map(({ role, label, color }) => (
                <a
                  key={role}
                  href={`http://localhost:5000/api/auth/demo-login?role=${role}`}
                  style={{
                    backgroundColor: color,
                    border: "2px solid #000",
                    boxShadow: "3px 3px 0 #000",
                    padding: "8px 12px",
                    fontSize: "12px",
                    fontWeight: 800,
                    color: "#000",
                    textDecoration: "none",
                    display: "block",
                    textAlign: "center",
                    transition: "transform 0.08s, box-shadow 0.08s",
                    fontFamily: FONT,
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.transform = "translate(-2px,-2px)"; e.currentTarget.style.boxShadow = "5px 5px 0 #000"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "3px 3px 0 #000"; }}
                >
                  {label} →
                </a>
              ))}
            </div>
          </div>
        </div>

        <button
          onClick={() => navigate("/")}
          onMouseEnter={backHover}
          onMouseLeave={backLeave}
          style={{
            marginTop: "20px",
            background: "transparent",
            border: "2px solid transparent",
            fontSize: "13px",
            fontWeight: 700,
            color: "#888",
            cursor: "pointer",
            fontFamily: FONT,
            textDecoration: "underline",
            padding: "6px 10px",
            transition: "all 0.12s ease",
            ...enterMotion(260, 0),
          }}
        >
          <FontAwesomeIcon icon={faArrowLeft} /> Về trang chủ
        </button>
      </div>
    </div>
  );
};

export default Login;