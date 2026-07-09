const express    = require("express");
const multer     = require("multer");
const XLSX       = require("xlsx");
const { protect, adminOnly } = require("../../middlewares/auth.middleware");
const Course     = require("../../models/Course");
const Class      = require("../../models/Class");
const Enrollment = require("../../models/Enrollment");
const Teaching   = require("../../models/Teaching");
const { deleteDocsByClassIds } = require("./shared");

const router = express.Router();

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

// POST /api/admin/courses/upload
router.post("/upload", protect, adminOnly, upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "Vui lòng upload file Excel." });
    const rows = parseXlsx(req.file.buffer);
    if (!rows.length) return res.status(400).json({ message: "File Excel không có dữ liệu." });

    let inserted = 0, skipped = 0, total = 0;
    const errors = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const code = (row.code || row.Code || row["Mã môn"] || "").toString().trim().toUpperCase();
      const name = (row.name || row.Name || row["Tên môn"] || row["Tên môn học"] || "").toString().trim();
      const description = (row.description || row.Description || row["Mô tả"] || "").toString().trim();
      if (!code) { errors.push(`Dòng ${i + 2}: Mã môn trống`); continue; }
      if (!name) { errors.push(`Dòng ${i + 2}: Tên môn trống`); continue; }
      total++;
      try {
        if (await Course.findOne({ code })) { skipped++; continue; }
        await Course.create({ code, name, description, createdBy: req.user?.id });
        inserted++;
      } catch (e) { errors.push(`Dòng ${i + 2}: "${code}" — ${e.message}`); }
    }
    res.json({ message: `Tạo mới: ${inserted}, bỏ qua (trùng mã): ${skipped}.`, inserted, skipped, total, errors });
  } catch { res.status(500).json({ message: "Lỗi xử lý file." }); }
});

// GET /api/admin/courses
router.get("/", protect, adminOnly, async (req, res) => {
  try {
    const { search, limit = 100 } = req.query;
    const filter = {};
    if (search) filter.$or = [{ code: new RegExp(search, "i") }, { name: new RegExp(search, "i") }];
    const courses = await Course.find(filter).sort({ createdAt: -1 }).limit(Number(limit)).lean();
    const coursesWithCounts = await Promise.all(courses.map(async (c) => ({
      ...c,
      classCount: await Class.countDocuments({ courseId: c._id }),
    })));
    res.json({ courses: coursesWithCounts, total: coursesWithCounts.length });
  } catch { res.status(500).json({ message: "Lỗi server" }); }
});

// POST /api/admin/courses
router.post("/", protect, adminOnly, async (req, res) => {
  try {
    const { code, name, description = "" } = req.body;
    if (!code?.trim() || !name?.trim()) return res.status(400).json({ message: "Mã môn và tên môn là bắt buộc." });
    const upperCode = code.trim().toUpperCase();
    if (await Course.findOne({ code: upperCode })) return res.status(400).json({ message: `Mã môn "${upperCode}" đã tồn tại.` });
    const course = await Course.create({ code: upperCode, name: name.trim(), description: description.trim(), createdBy: req.user?.id });
    res.status(201).json({ course });
  } catch { res.status(500).json({ message: "Lỗi server" }); }
});

// DELETE /api/admin/courses/:courseId
router.delete("/:courseId", protect, adminOnly, async (req, res) => {
  try {
    const { courseId } = req.params;
    const classIds = (await Class.find({ courseId }).select("_id").lean()).map(c => c._id);
    await Promise.all([
      Course.findByIdAndDelete(courseId),
      Class.deleteMany({ courseId }),
      Enrollment.deleteMany({ classId: { $in: classIds } }),
      Teaching.deleteMany({ classId: { $in: classIds } }),
      deleteDocsByClassIds(classIds),
    ]);
    res.json({ message: "Đã xoá môn học và toàn bộ lớp." });
  } catch { res.status(500).json({ message: "Lỗi server" }); }
});

module.exports = router;