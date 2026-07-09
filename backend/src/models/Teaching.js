// models/Teaching.js
const mongoose = require("mongoose");

const teachingSchema = new mongoose.Schema(
  {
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
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      default: null,
    },
    // teacherId được điền sau khi user đăng nhập lần đầu
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    addedBy: { type: String, default: null },
  },
  { timestamps: true }
);

// Unique: 1 email chỉ dạy 1 lần trong 1 lớp
// Nhưng cùng email có thể dạy nhiều lớp 
teachingSchema.index({ email: 1, classId: 1 }, { unique: true });
teachingSchema.index({ teacherId: 1, courseId: 1 });

module.exports = mongoose.model("Teaching", teachingSchema);