import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import LandingPage    from "./pages/LandingPage";
import Login          from "./pages/Login";
import AuthCallback   from "./pages/AuthCallback";
import Dashboard      from "./pages/Dashboard";
import TeacherChat    from "./pages/TeacherChat";
import StudentChat    from "./pages/StudentChat";
import AdminCallback  from "./pages/AdminCallback";
import AdminDashboard from "./pages/AdminDashboard";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* ── Public ── */}
        <Route path="/"              element={<LandingPage />} />
        <Route path="/login"         element={<Login />} />
        <Route path="/auth/callback" element={<AuthCallback />} />

        {/* ── App ── */}
        <Route path="/dashboard"    element={<Dashboard />} />
        <Route path="/teacher-chat" element={<TeacherChat />} />
        <Route path="/student-chat" element={<StudentChat />} />

        {/* ── Admin ── */}
        <Route path="/admin/login"    element={<Navigate to="/login" replace />} />
        <Route path="/admin/callback" element={<AdminCallback />} />
        <Route path="/admin"          element={<AdminDashboard />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;