const express  = require("express");
const path     = require("path");
const fs       = require("fs");
const { protect, adminOnly } = require("../../middlewares/auth.middleware");
const { verifyToken } = require("../../utils/jwt");
const { docUpload, DOC_DIR, UPLOAD_DIR } = require("./shared");
const Document = require("../../models/Document");
const Class    = require("../../models/Class");

const router = express.Router();

// GET /api/admin/classes/:classId/documents
router.get("/classes/:classId/documents", protect, adminOnly, async (req, res) => {
  try {
    const docs = await Document.find({ classId: req.params.classId }).sort({ createdAt: -1 }).lean();
    res.json({ documents: docs });
  } catch { res.status(500).json({ message: "Lỗi server" }); }
});

// POST /api/admin/classes/:classId/documents
router.post(
  "/classes/:classId/documents",
  protect, adminOnly,
  docUpload.array("files", 20),
  async (req, res) => {
    try {
      const { classId } = req.params;
      if (!await Class.findById(classId)) return res.status(404).json({ message: "Không tìm thấy lớp." });
      if (!req.files?.length) return res.status(400).json({ message: "Vui lòng chọn ít nhất một file." });

      const created = await Document.insertMany(
        req.files.map(f => ({
          classId,
          originalName: f.originalname,
          storedName:   f.filename,
          mimetype:     f.mimetype,
          size:         f.size,
          uploadedBy:   req.user?.email || "admin",
          status:       "pending",
        }))
      );

      const pythonUrl = process.env.PYTHON_SERVICE_URL;
      if (pythonUrl) {
        Promise.all(
          created.map(doc =>
            fetch(`${pythonUrl}/ingest`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                docId:    doc._id.toString(),
                classId:  doc.classId.toString(),
                filePath: path.join(DOC_DIR, doc.storedName),
                mimeType: doc.mimetype,
                fileName: doc.originalName,
              }),
            }).catch(err => console.error(`[ingest trigger] docId=${doc._id}`, err.message))
          )
        );
      }

      res.status(201).json({ message: `Đã upload ${created.length} tài liệu. Đang xử lý RAG...`, documents: created });
    } catch (err) {
      (req.files || []).forEach(f => fs.unlink(f.path, () => {}));
      console.error("[uploadDocuments]", err);
      res.status(500).json({ message: "Lỗi upload tài liệu." });
    }
  }
);

// GET /api/admin/documents/:docId/download?token=
router.get("/documents/:docId/download", async (req, res) => {
  try {
    const token = req.query.token || req.headers.authorization?.split(" ")[1];
    if (!token) return res.status(401).json({ message: "Không có token." });

    let decoded;
    try { decoded = verifyToken(token); } catch { return res.status(401).json({ message: "Token không hợp lệ." }); }
    if (decoded.role !== "admin") return res.status(403).json({ message: "Chỉ admin mới có quyền." });

    const doc = await Document.findById(req.params.docId).lean();
    if (!doc) return res.status(404).json({ message: "Không tìm thấy tài liệu." });

    const filePath = path.join(UPLOAD_DIR, "documents", doc.storedName);
    if (!fs.existsSync(filePath)) return res.status(404).json({ message: "File không tồn tại trên server." });

    res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(doc.originalName)}`);
    res.setHeader("Content-Type", doc.mimetype || "application/octet-stream");
    res.sendFile(filePath, { root: "/" });
  } catch { res.status(500).json({ message: "Lỗi server" }); }
});

// DELETE /api/admin/documents/:docId
router.delete("/documents/:docId", protect, adminOnly, async (req, res) => {
  try {
    const doc = await Document.findById(req.params.docId);
    if (!doc) return res.status(404).json({ message: "Không tìm thấy tài liệu." });

    fs.unlink(path.join(UPLOAD_DIR, "documents", doc.storedName), () => {});

    const pythonUrl = process.env.PYTHON_SERVICE_URL;
    if (pythonUrl) {
      fetch(`${pythonUrl}/delete-vectors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ doc_id: doc._id.toString(), file_name: doc.originalName }),
      }).catch(err => console.error(`[delete-vectors] docId=${doc._id}:`, err.message));
    }

    await Document.findByIdAndDelete(req.params.docId);
    res.json({ message: "Đã xoá tài liệu." });
  } catch { res.status(500).json({ message: "Lỗi server" }); }
});

// GET /api/admin/debug/storage
router.get("/debug/storage", protect, adminOnly, (req, res) => {
  try {
    const exists = fs.existsSync(DOC_DIR);
    const files = exists
      ? fs.readdirSync(DOC_DIR).map(name => {
          const stat = fs.statSync(path.join(DOC_DIR, name));
          return { name, sizeKB: (stat.size / 1024).toFixed(1), modified: stat.mtime };
        })
      : [];
    res.json({ UPLOAD_DIR, DOC_DIR, exists, fileCount: files.length, files });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;