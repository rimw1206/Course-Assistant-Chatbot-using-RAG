import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

const AdminCallback = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    if (token) {
      localStorage.setItem("token", token);
      // Verify token đã lưu trước khi navigate
      const saved = localStorage.getItem("token");
      console.log("Token saved:", saved ? "YES" : "NO");
      setTimeout(() => navigate("/admin"), 100);
    } else {
      navigate("/login?error=auth_failed");
    }
  }, [navigate]);

  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", fontFamily: "system-ui" }}>
      Đang xác thực...
    </div>
  );
};

export default AdminCallback;