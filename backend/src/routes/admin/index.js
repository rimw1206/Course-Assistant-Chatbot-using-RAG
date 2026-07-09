const express = require("express");

const authRoutes       = require("./auth.routes");
const whitelistRoutes  = require("./whitelist.routes");
const courseRoutes     = require("./course.routes");
const classRoutes      = require("./class.routes");
const memberRoutes     = require("./member.routes");
const documentRoutes   = require("./document.routes");
const internalRoutes   = require("./internal.routes");
const bulkUploadRoutes = require("./bulk-upload.routes");
const statsRoutes      = require("./stats.routes");

const router = express.Router();

// Auth
router.use("/auth", authRoutes);

// Stats + Users
router.use("/", statsRoutes);

// Whitelist
router.use("/whitelist", whitelistRoutes);

// Bulk upload (Courses + Classes + Members trong 1 file Excel)
router.use("/data", bulkUploadRoutes);

// Courses CRUD
router.use("/courses", courseRoutes);

// Classes (nested under courses)
router.use("/courses/:courseId/classes", classRoutes);

// Members (nested under classes)
router.use("/classes/:classId/members", memberRoutes);

// Documents
router.use("/", documentRoutes);

// Internal endpoints (cho python-service)
router.use("/internal", internalRoutes);

module.exports = router;