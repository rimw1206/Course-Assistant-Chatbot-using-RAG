const express  = require("express");
const passport = require("../../config/passport");
const { generateToken } = require("../../utils/jwt");

const router = express.Router();

// GET /api/admin/auth/google
router.get("/google", passport.authenticate("google-admin", { scope: ["profile", "email"] }));

// GET /api/admin/auth/google/callback
router.get(
  "/google/callback",
  passport.authenticate("google-admin", {
    failureRedirect: `${process.env.FRONTEND_URL}/login?error=not_admin`,
    session: false,
  }),
  (req, res) => res.redirect(`${process.env.FRONTEND_URL}/admin/callback?token=${generateToken(req.user)}`)
);

module.exports = router;