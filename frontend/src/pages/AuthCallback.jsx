import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const AuthCallback = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");

    if (!token) {
      navigate("/login?error=auth_failed");
      return;
    }

    localStorage.setItem("token", token);

    fetch(`${API}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then(({ user }) => {
        if (!user) {
          navigate("/login?error=auth_failed");
          return;
        }

        navigate(user.role === "admin" ? "/admin" : "/dashboard");
      })
      .catch(() => navigate("/login?error=auth_failed"));
  }, [navigate]);

  return <div>Đang xác thực...</div>;
};

export default AuthCallback;