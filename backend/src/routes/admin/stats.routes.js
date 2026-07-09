const express    = require("express");
const { protect, adminOnly } = require("../../middlewares/auth.middleware");
const User       = require("../../models/User");
const Whitelist  = require("../../models/Whitelist");
const Course     = require("../../models/Course");
const Class      = require("../../models/Class");

const router = express.Router();

// GET /api/admin/stats
router.get("/stats", protect, adminOnly, async (req, res) => {
  try {
    const [totalWhitelist, students, teachers, registeredUsers, totalCourses, totalClasses] = await Promise.all([
      Whitelist.countDocuments({ isActive: true }),
      Whitelist.countDocuments({ role: "student", isActive: true }),
      Whitelist.countDocuments({ role: "teacher", isActive: true }),
      User.countDocuments({ role: { $ne: "admin" } }),
      Course.countDocuments(),
      Class.countDocuments(),
    ]);
    res.json({ totalWhitelist, students, teachers, registeredUsers, totalCourses, totalClasses });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// GET /api/admin/users
router.get("/users", protect, adminOnly, async (req, res) => {
  try {
    const { role, search, page = 1, limit = 50 } = req.query;
    const filter = { role: { $ne: "admin" } };
    if (role) filter.role = role;
    if (search) filter.$or = [{ email: { $regex: search, $options: "i" } }, { name: { $regex: search, $options: "i" } }];
    const [total, users] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(Number(limit)).select("email name role avatar isActive createdAt").lean(),
    ]);
    res.json({ total, page: Number(page), users });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;