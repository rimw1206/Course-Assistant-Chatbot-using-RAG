const express    = require("express");
const multer     = require("multer");
const XLSX       = require("xlsx");
const { protect, adminOnly } = require("../../middlewares/auth.middleware");
const Class      = require("../../models/Class");
const Enrollment = require("../../models/Enrollment");
const Teaching   = require("../../models/Teaching");
const User       = require("../../models/User");
const Whitelist  = require("../../models/Whitelist");

const router = express.Router({ mergeParams: true }); // để lấy :classId từ parent

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.includes("spreadsheet") || file.mimetype.includes("excel") || file.originalname.match(/\.xlsx?$/i))
      cb(null, true);
    else cb(new Error("Chỉ chấp nhận file Excel (.xlsx / .xls)"));
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

const parseXlsx = (buffer) => {
  const wb = XLSX.read(buffer, { type: "buffer" });
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "" });
};

const normalizeRole = (raw) => {
  const r = raw.toString().trim().toLowerCase();
  if (["student","sv","sinhvien","sinh viên"].includes(r)) return "student";
  if (["teacher","gv","giangvien","giảng viên","lecturer"].includes(r)) return "teacher";
  return null;
};

// GET /api/admin/classes/:classId/members
router.get("/", protect, adminOnly, async (req, res) => {
  try {
    const { classId } = req.params;
    const [teachings, enrollments] = await Promise.all([
      Teaching.find({ classId }).populate("teacherId", "name email avatar role").lean(),
      Enrollment.find({ classId }).populate("studentId", "name email avatar role").lean(),
    ]);

    const teachers = teachings.map(t => ({
      _id:      t.teacherId?._id || t._id,
      name:     t.teacherId?.name  || null,
      email:    t.teacherId?.email || t.email,
      avatar:   t.teacherId?.avatar || null,
      role:     "teacher",
      joinedAt: t.createdAt,
      pending:  !t.teacherId,
    }));

    const students = enrollments.map(e => ({
      _id:      e.studentId?._id || e._id,
      name:     e.studentId?.name  || null,
      email:    e.studentId?.email || e.email,
      avatar:   e.studentId?.avatar || null,
      role:     "student",
      joinedAt: e.createdAt,
      pending:  !e.studentId,
    }));

    res.json({ teachers, students });
  } catch { res.status(500).json({ message: "Lỗi server" }); }
});

// POST /api/admin/classes/:classId/members/upload
router.post("/upload", protect, adminOnly, upload.single("file"), async (req, res) => {
  try {
    const { classId } = req.params;
    if (!await Class.findById(classId)) return res.status(404).json({ message: "Không tìm thấy lớp." });
    if (!req.file) return res.status(400).json({ message: "Vui lòng upload file Excel." });

    const classData = await Class.findById(classId).lean();
    const rows = parseXlsx(req.file.buffer);
    let inserted = 0, skipped = 0, total = 0;
    const errors = [];

    const emailsInFile = [...new Set(rows.map(r => (r.email || r.Email || "").toString().trim().toLowerCase()).filter(Boolean))];
    const existingUsers = emailsInFile.length
      ? await User.find({ email: { $in: emailsInFile } }).select("_id email").lean()
      : [];
    const userMap = new Map(existingUsers.map(u => [u.email, u]));
    const whitelistRows = emailsInFile.length
      ? await Whitelist.find({ email: { $in: emailsInFile }, isActive: true }).select("email role").lean()
      : [];
    const whitelistRoleByEmail = new Map(whitelistRows.map(w => [w.email, normalizeRole(w.role)]));

    for (let i = 0; i < rows.length; i++) {
      const row   = rows[i];
      const email = (row.email || row.Email || "").toString().trim().toLowerCase();
      const role  = normalizeRole(row.role || row.Role || "");

      if (!email) { errors.push(`Dòng ${i + 2}: Email trống`); continue; }
      if (!role)  { errors.push(`Dòng ${i + 2}: Role không hợp lệ`); continue; }
      if (!whitelistRoleByEmail.has(email)) {
        errors.push(`Dòng ${i + 2}: Email "${email}" chưa có trong whitelist`);
        continue;
      }

      total++;
      try {
        const userId = userMap.get(email)?._id || null;
        if (role === "student") {
          if (await Enrollment.findOne({ email, classId })) { skipped++; continue; }
          await Enrollment.create({ email, classId, studentId: userId, addedBy: req.user?.email });
        } else {
          if (await Teaching.findOne({ email, classId })) { skipped++; continue; }
          await Teaching.create({ email, classId, courseId: classData?.courseId, teacherId: userId, addedBy: req.user?.email });
        }
        inserted++;
      } catch (e) {
        if (e.code === 11000) { skipped++; }
        else errors.push(`Dòng ${i + 2}: "${email}" — ${e.message}`);
      }
    }
    res.json({ message: `Thêm mới: ${inserted}, bỏ qua (đã có): ${skipped}.`, inserted, skipped, total, errors });
  } catch { res.status(500).json({ message: "Lỗi xử lý file." }); }
});

// DELETE /api/admin/classes/:classId/members/:userId
router.delete("/:userId", protect, adminOnly, async (req, res) => {
  try {
    const { classId, userId } = req.params;
    const { role } = req.query;

    if (role === "student") {
      const rec = await Enrollment.findOne({ classId, $or: [{ studentId: userId }, { _id: userId }] });
      if (rec) await Enrollment.findByIdAndDelete(rec._id);
    } else if (role === "teacher") {
      const rec = await Teaching.findOne({ classId, $or: [{ teacherId: userId }, { _id: userId }] });
      if (rec) await Teaching.findByIdAndDelete(rec._id);
    } else {
      return res.status(400).json({ message: "role phải là student hoặc teacher" });
    }
    res.json({ message: "Đã xoá." });
  } catch { res.status(500).json({ message: "Lỗi server" }); }
});

module.exports = router;