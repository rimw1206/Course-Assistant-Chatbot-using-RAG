const express    = require("express");
const multer     = require("multer");
const { protect, adminOnly } = require("../../middlewares/auth.middleware");
const Whitelist  = require("../../models/Whitelist");
const User       = require("../../models/User");

const router = express.Router();

// ── multer: Excel (memory) ────────────────────────────────────
const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.includes("spreadsheet") || file.mimetype.includes("excel") || file.originalname.match(/\.xlsx?$/i))
      cb(null, true);
    else cb(new Error("Chỉ chấp nhận file Excel (.xlsx / .xls)"));
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

const XLSX = require("xlsx");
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

// POST /api/admin/whitelist/upload
router.post("/upload", protect, adminOnly, upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "Không có file được gửi lên" });
    const rows = parseXlsx(req.file.buffer);
    if (!rows.length) return res.status(400).json({ message: "File Excel không có dữ liệu" });

    const errors = [];
    const items = rows.map((row, idx) => ({
      line: idx + 2,
      email: (row.email || row.Email || "").toString().trim().toLowerCase(),
      role: normalizeRole(row.role || row.Role || row["Vai trò"] || ""),
    }));

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const validItems = [];
    items.forEach((item) => {
      if (!item.email || !emailRegex.test(item.email)) {
        errors.push(`Dòng ${item.line}: email không hợp lệ`);
        return;
      }
      if (!item.role) {
        errors.push(`Dòng ${item.line}: role không hợp lệ`);
        return;
      }
      validItems.push(item);
    });

    if (errors.length > 0) {
      return res.status(400).json({ message: "Upload thất bại: dữ liệu không hợp lệ", hasErrors: true, errors });
    }

    const latestByEmail = new Map();
    validItems.forEach((item) => latestByEmail.set(item.email, item));
    const commitItems = [...latestByEmail.values()].map(({ email, role }) => ({ email, role }));

    const result = await Whitelist.bulkWrite(commitItems.map(({ email, role }) => ({
      updateOne: { filter: { email }, update: { $set: { email, role, isActive: true, addedBy: req.user.email } }, upsert: true },
    })));
    await Promise.all(commitItems.map(({ email, role }) => User.updateOne({ email }, { $set: { role } })));

    return res.status(200).json({
      message: "Upload thành công",
      hasErrors: false,
      errors: [],
      inserted: result.upsertedCount || 0,
      updated: result.modifiedCount || 0,
      total: commitItems.length,
    });
  } catch (err) { return res.status(500).json({ message: err.message || "Lỗi server" }); }
});

// GET /api/admin/whitelist
router.get("/", protect, adminOnly, async (req, res) => {
  try {
    const { role, search, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (search) filter.email = { $regex: search, $options: "i" };
    const [total, items] = await Promise.all([
      Whitelist.countDocuments(filter),
      Whitelist.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(Number(limit)).lean(),
    ]);
    res.json({ total, page: Number(page), items });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// DELETE /api/admin/whitelist/:id
router.delete("/:id", protect, adminOnly, async (req, res) => {
  try {
    const whitelistEntry = await Whitelist.findById(req.params.id);
    if (!whitelistEntry) return res.status(404).json({ message: "Không tìm thấy dữ liệu whitelist." });

    await User.deleteOne({ email: whitelistEntry.email });
    await Whitelist.findByIdAndDelete(req.params.id);

    res.json({ message: "Đã xoá whitelist và tài khoản user liên kết." });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;