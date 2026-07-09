// models/Enrollment.js
const mongoose = require("mongoose");

const enrollmentSchema = new mongoose.Schema(
  {
    // email luôn có — dùng để add trước khi user đăng nhập
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
    },
    // studentId được điền sau khi user đăng nhập lần đầu
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    addedBy: { type: String, default: null },
  },
  { timestamps: true }
);

// Unique: 1 email chỉ enroll 1 lần trong 1 lớp
// Nhưng cùng email có thể enroll nhiều lớp khác nhau 
enrollmentSchema.index({ email: 1, classId: 1 }, { unique: true });
enrollmentSchema.index({ studentId: 1 }); // để query nhanh khi fetch classes

module.exports = mongoose.model("Enrollment", enrollmentSchema);