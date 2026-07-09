const express    = require("express");
const multer     = require("multer");
const XLSX       = require("xlsx");
const { protect, adminOnly } = require("../../middlewares/auth.middleware");
const Course     = require("../../models/Course");
const Class      = require("../../models/Class");
const Enrollment = require("../../models/Enrollment");
const Teaching   = require("../../models/Teaching");
const { deleteDocsByClassIds } = require("./shared");

const router = express.Router({ mergeParams: true }); // để lấy :courseId từ parent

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

// POST /api/admin/courses/:courseId/classes/upload
router.post("/upload", protect, adminOnly, upload.single("file"), async (req, res) => {
  try {
    const { courseId } = req.params;
    if (!await Course.findById(courseId)) return res.status(404).json({ message: "Không tìm thấy môn học." });
    if (!req.file) return res.status(400).json({ message: "Vui lòng upload file Excel." });

    const rows = parseXlsx(req.file.buffer);
    let inserted = 0, skipped = 0, total = 0;
    const errors = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const code     = (row.code || row.Code || row["Mã lớp"] || "").toString().trim().toUpperCase();
      const name     = (row.name || row.Name || row["Tên lớp"] || "").toString().trim();
      const semester = (row.semester || row.Semester || row["Học kỳ"] || "").toString().trim();
      if (!code) { errors.push(`Dòng ${i + 2}: Mã lớp trống`); continue; }
      total++;
      try {
        if (await Class.findOne({ courseId, code })) { skipped++; continue; }
        await Class.create({ courseId, code, name, semester, createdBy: req.user?.id });
        inserted++;
      } catch (e) { errors.push(`Dòng ${i + 2}: "${code}" — ${e.message}`); }
    }
    res.json({ message: `Tạo mới: ${inserted}, bỏ qua: ${skipped}.`, inserted, skipped, total, errors });
  } catch { res.status(500).json({ message: "Lỗi xử lý file." }); }
});

// GET /api/admin/courses/:courseId/classes
router.get("/", protect, adminOnly, async (req, res) => {
  try {
    const { courseId } = req.params;
    const classes = await Class.find({ courseId }).sort({ code: 1 }).lean();
    const withCounts = await Promise.all(classes.map(async (cls) => ({
      ...cls,
      teacherCount: await Teaching.countDocuments({ classId: cls._id }),
      studentCount: await Enrollment.countDocuments({ classId: cls._id }),
    })));
    res.json({ classes: withCounts });
  } catch { res.status(500).json({ message: "Lỗi server" }); }
});

// POST /api/admin/courses/:courseId/classes
router.post("/", protect, adminOnly, async (req, res) => {
  try {
    const { courseId } = req.params;
    const { code, name = "", semester = "" } = req.body;
    if (!code?.trim()) return res.status(400).json({ message: "Mã lớp là bắt buộc." });
    const upperCode = code.trim().toUpperCase();
    if (await Class.findOne({ courseId, code: upperCode })) return res.status(400).json({ message: `Mã lớp "${upperCode}" đã tồn tại trong môn này.` });
    const cls = await Class.create({ courseId, code: upperCode, name: name.trim(), semester: semester.trim(), createdBy: req.user?.id });
    res.status(201).json({ class: cls });
  } catch { res.status(500).json({ message: "Lỗi server" }); }
});

// DELETE /api/admin/courses/:courseId/classes/:classId
router.delete("/:classId", protect, adminOnly, async (req, res) => {
  try {
    const { classId } = req.params;
    await Promise.all([
      Class.findByIdAndDelete(classId),
      Enrollment.deleteMany({ classId }),
      Teaching.deleteMany({ classId }),
      deleteDocsByClassIds([classId]),
    ]);
    res.json({ message: "Đã xoá lớp." });
  } catch { res.status(500).json({ message: "Lỗi server" }); }
});

module.exports = router;