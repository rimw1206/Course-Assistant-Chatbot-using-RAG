const express = require("express");
const router = express.Router();
const passport = require("../config/passport");
const { generateToken } = require("../utils/jwt");
const { protect } = require("../middlewares/auth.middleware");
const ctrl = require("../controllers/auth.controller");
const User = require("../models/User");

router.get("/me", protect, ctrl.getMe);

// ── USER GOOGLE LOGIN ─────────────────────────────────────────
router.get(
  "/google",
  passport.authenticate("google", { scope: ["profile", "email"] })
);

router.get(
  "/google/callback",
  (req, res, next) => {
    passport.authenticate("google", { session: false }, (err, user, info) => {
      if (err) return res.redirect(`${process.env.FRONTEND_URL}/login?error=server_error`);
      if (!user) return res.redirect(`${process.env.FRONTEND_URL}/login?error=${info?.message || "unknown"}`);
      req.user = user;
      next();
    })(req, res, next);
  },
  (req, res) => {
    const token = generateToken(req.user);
    res.redirect(`${process.env.FRONTEND_URL}/auth/callback?token=${token}`);
  }
);

// ── DEMO LOGIN (Bypass OAuth cho mục đích chấm điểm) ────────────────
router.get("/demo-login", async (req, res) => {
  const ALLOWED_ROLES = ["admin", "teacher", "student"];
  const role = req.query.role;
  if (!ALLOWED_ROLES.includes(role)) {
    return res.status(400).json({ message: "Role không hợp lệ. Dùng: admin | teacher | student" });
  }

  const email = `${role}@demo.com`;
  const user = await User.findOne({ email });
  if (!user) {
    return res.status(404).json({
      message: `Tài khoản demo chưa được khởi tạo. Hãy chắc chắn backend đã chạy seed thành công.`,
    });
  }

  const token = generateToken(user);
  return res.redirect(`${process.env.FRONTEND_URL}/auth/callback?token=${token}`);
});

module.exports = router;