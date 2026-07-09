// models/Class.js
const mongoose = require("mongoose");

const classSchema = new mongoose.Schema(
  {
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },
    // e.g. "N01", "N02", "CQ2023"
    code: {
      type: String,
      required: [true, "Mã lớp là bắt buộc"],
      trim: true,
      uppercase: true,
    },
    // e.g. "Lớp N01 - Thứ 2 tiết 1-3"  (optional)
    name: {
      type: String,
      default: "",
    },
    // e.g. "HK1-2025"
    semester: {
      type: String,
      default: "",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

// A class code must be unique within a course
classSchema.index({ courseId: 1, code: 1 }, { unique: true });

module.exports = mongoose.model("Class", classSchema);