import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const useUser = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => {
    const token = localStorage.getItem("token");
    return !!token;
  });

  useEffect(() => {
    let isMounted = true;
    const token = localStorage.getItem("token");

    if (!token) {
      return;
    }

    fetch(`${API}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then(({ user }) => {
        isMounted && setUser(user || null);
        isMounted && setLoading(false);
      })
      .catch(() => {
        isMounted && setUser(null);
        isMounted && setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  return { user, loading };
};

export default useUser;
