const multer = require("multer");
const path   = require("path");
const fs     = require("fs");
const crypto = require("crypto");
const Document = require("../models/Document");

// ── Upload paths ───────────────────────────────────────────
const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(__dirname, "../../uploads");
const DOC_DIR = path.join(UPLOAD_DIR, "documents");

// Tạo folder khi module load
try {
  fs.mkdirSync(DOC_DIR, { recursive: true });
  console.log(`[uploads] Document folder ready: ${DOC_DIR}`);
} catch (err) {
  console.error(`[uploads] FATAL: Cannot create upload folder ${DOC_DIR}:`, err.message);
}

// ── multer: Documents (disk) ───────────────────────────────
const ALLOWED_DOC_EXTS = [".pdf", ".docx", ".doc", ".pptx", ".ppt", ".txt"];

const docUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, DOC_DIR),
    filename:    (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    ALLOWED_DOC_EXTS.includes(ext)
      ? cb(null, true)
      : cb(new Error(`Chỉ hỗ trợ: ${ALLOWED_DOC_EXTS.join(", ")}`));
  },
  limits: { fileSize: 50 * 1024 * 1024 },
});

// ── Helper: xoá documents + vectors theo classIds ─────────
const deleteDocsByClassIds = async (classIds, pythonServiceUrl = null) => {
  if (!classIds?.length) return;
  const docs = await Document.find({ classId: { $in: classIds } }).select("storedName").lean();
  await Document.deleteMany({ classId: { $in: classIds } });
  docs.forEach(d => fs.unlink(path.join(DOC_DIR, d.storedName), () => {}));

  const pyUrl = pythonServiceUrl || process.env.PYTHON_SERVICE_URL;
  if (pyUrl) {
    for (const classId of classIds) {
      fetch(`${pyUrl}/delete-vectors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ class_id: String(classId) }),
      }).catch(err => console.error(`[delete-vectors] classId=${classId}:`, err.message));
    }
  }
};

module.exports = { UPLOAD_DIR, DOC_DIR, docUpload, deleteDocsByClassIds };