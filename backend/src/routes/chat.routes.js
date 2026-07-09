const express = require("express");
const router = express.Router();
const { protect } = require("../middlewares/auth.middleware");
const { requireClassAccess, requireSessionAccess } = require("../middlewares/access.middleware");
const ctrl = require("../controllers/chat.controller");

router.get("/classes/:classId/sessions", protect, requireClassAccess, ctrl.listSessions);
router.post("/classes/:classId/sessions", protect, requireClassAccess, ctrl.createSession);

router.put("/sessions/:sessionId", protect, requireSessionAccess, ctrl.updateSession);
router.delete("/sessions/:sessionId", protect, requireSessionAccess, ctrl.deleteSession);

router.get("/sessions/:sessionId/messages", protect, requireSessionAccess, ctrl.getMessages);
router.post("/sessions/:sessionId/messages", protect, requireSessionAccess, ctrl.postMessage);

// Deprecated, changed back to /chat as per old logic or use stream
router.post("/sessions/:sessionId/chat", protect, requireSessionAccess, ctrl.chat);
router.post("/sessions/:sessionId/chat-stream", protect, requireSessionAccess, ctrl.chatStream);

router.put("/internal/sessions/:sessionId/summary", ctrl.updateSummary);

module.exports = router;