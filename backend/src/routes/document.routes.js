const express = require("express");
const router = express.Router();
const { protect, teacherOnly } = require("../middlewares/auth.middleware");
const { requireClassAccess, requireTeacherOfClass } = require("../middlewares/access.middleware");
const { docUpload } = require("../config/upload");
const ctrl = require("../controllers/document.controller");

router.get("/classes/:classId/documents", protect, requireClassAccess, ctrl.listDocuments);
router.post("/classes/:classId/documents", protect, teacherOnly, requireTeacherOfClass, docUpload.array("files", 20), ctrl.uploadDocuments);

router.delete("/documents/:docId", protect, ctrl.deleteDocument);
router.get("/documents/:docId/download", ctrl.downloadDocument);

module.exports = router;