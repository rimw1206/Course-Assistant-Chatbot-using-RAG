const express = require("express");
const router = express.Router();
const { protect } = require("../middlewares/auth.middleware");
const ctrl = require("../controllers/user.controller");

router.get("/my/classes", protect, ctrl.getMyClasses);

module.exports = router;