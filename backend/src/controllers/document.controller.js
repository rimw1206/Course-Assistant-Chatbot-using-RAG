const fs = require("fs");
const path = require("path");
const Document = require("../models/Document");
const { DOC_DIR } = require("../config/upload");
const documentService = require("../services/document.service");
const { verifyToken } = require("../utils/jwt");
const { isTeachingClass, isEnrolledInClass } = require("../utils/class-access");

exports.listDocuments = async (req, res) => {
  try {
    const docs = await Document.find({ classId: req.params.classId })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ documents: docs });
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

const normalizeFilename = (name = "") => {
  try {
    const decoded = Buffer.from(String(name), "latin1").toString("utf8");
    return decoded.includes("\ufffd") ? name : decoded;
  } catch {
    return name;
  }
};

exports.uploadDocuments = async (req, res) => {
  try {
    const { classId } = req.params;
    if (!req.files?.length)
      return res.status(400).json({ message: "Vui lòng chọn ít nhất một file." });

    const created = await Document.insertMany(
      req.files.map(f => ({
        classId,
        originalName: normalizeFilename(f.originalname),
        storedName:   f.filename,
        mimetype:     f.mimetype,
        size:         f.size,
        uploadedBy:   req.user.email,
        status:       "pending",
      }))
    );

    documentService.triggerIngestion(created);
    res.status(201).json({ message: `Đã upload ${created.length} tài liệu.`, documents: created });
  } catch (err) {
    (req.files || []).forEach(f => fs.unlink(f.path, () => {}));
    console.error("[teacher uploadDocuments]", err);
    res.status(500).json({ message: "Lỗi upload tài liệu." });
  }
};

exports.deleteDocument = async (req, res) => {
  try {
    const docId = req.params.docId;
    const doc = await Document.findById(docId);
    if (!doc) return res.status(404).json({ message: "Không tìm thấy tài liệu." });

    if (req.user.role !== "admin") {
      if (req.user.role !== "teacher")
        return res.status(403).json({ message: "Chỉ giảng viên mới có quyền xoá." });
      if (!await isTeachingClass(req.user, doc.classId))
        return res.status(403).json({ message: "Bạn không dạy lớp này." });
    }

    await documentService.deleteDocumentLogic(docId);
    res.json({ message: "Đã xoá tài liệu." });
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

exports.downloadDocument = async (req, res) => {
  try {
    const token = req.query.token || req.headers.authorization?.split(" ")[1];
    if (!token) return res.status(401).json({ message: "Không có token." });

    let decoded;
    try { decoded = verifyToken(token); }
    catch { return res.status(401).json({ message: "Token không hợp lệ." }); }

    const doc = await Document.findById(req.params.docId).lean();
    if (!doc) return res.status(404).json({ message: "Không tìm thấy tài liệu." });

    if (decoded.role !== "admin") {
      const userObj = { _id: decoded.id, email: decoded.email };
      if (decoded.role === "teacher") {
        if (!await isTeachingClass(userObj, doc.classId)) return res.status(403).json({ message: "Không có quyền." });
      } else if (decoded.role === "student") {
        if (!await isEnrolledInClass(userObj, doc.classId)) return res.status(403).json({ message: "Không có quyền." });
      } else {
        return res.status(403).json({ message: "Không có quyền." });
      }
    }

    const filePath = path.join(DOC_DIR, doc.storedName);
    if (!fs.existsSync(filePath))
      return res.status(404).json({ message: "File không tồn tại trên server." });

    res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(doc.originalName)}`);
    res.setHeader("Content-Type", doc.mimetype || "application/octet-stream");
    res.sendFile(filePath, { root: "/" });
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};
