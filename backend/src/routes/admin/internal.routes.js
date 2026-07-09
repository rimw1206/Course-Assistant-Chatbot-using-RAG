const express  = require("express");
const ChatSession = require("../../models/ChatSession");
const Document    = require("../../models/Document");

const router = express.Router();

const verifyInternalSecret = (req, res) => {
  const secret = req.headers["x-internal-secret"];
  if (!secret || secret !== process.env.INTERNAL_API_SECRET) {
    res.status(403).json({ message: "Forbidden" });
    return false;
  }
  return true;
};

// PUT /api/admin/internal/documents/:docId/status
// Chỉ dành cho python-service gọi nội bộ
router.put("/documents/:docId/status", async (req, res) => {
  try {
    if (!verifyInternalSecret(req, res)) return;

    const { status, errorMsg = "" } = req.body;
    const allowed = ["processing", "ready", "error"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: `status phải là: ${allowed.join(", ")}` });
    }

    const doc = await Document.findByIdAndUpdate(
      req.params.docId,
      { $set: { status, errorMsg } },
      { new: true }
    );
    if (!doc) return res.status(404).json({ message: "Không tìm thấy tài liệu." });

    res.json({ message: "Đã cập nhật status.", document: doc });
  } catch { res.status(500).json({ message: "Lỗi server" }); }
});

// PUT /api/internal/sessions/:sessionId/summary
// Chỉ dành cho python-service gọi nội bộ
router.put("/sessions/:sessionId/summary", async (req, res) => {
  try {
    if (!verifyInternalSecret(req, res)) return;

    const { summary, summarizedCount } = req.body;
    if (typeof summary !== "string") {
      return res.status(400).json({ message: "summary must be a string" });
    }

    const session = await ChatSession.findByIdAndUpdate(
      req.params.sessionId,
      { summary, summarizedCount: summarizedCount ?? 0 },
      { new: true }
    );
    if (!session) return res.status(404).json({ message: "Session not found" });

    res.json({ ok: true });
  } catch (err) { res.status(500).json({ message: err.message || "Lỗi server" }); }
});

module.exports = router;