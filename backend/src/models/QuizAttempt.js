// models/QuizAttempt.js
const mongoose = require("mongoose");

const ResultSchema = new mongoose.Schema({
  questionIdx: { type: Number },
  selected:    { type: Number },   // -1 = không chọn (thoát giữa chừng)
  correct:     { type: Number },
  isCorrect:   { type: Boolean },
  explanation: { type: String, default: "" },
}, { _id: false });

const QuizAttemptSchema = new mongoose.Schema({
  quizId:         { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true, index: true },
  classId:        { type: mongoose.Schema.Types.ObjectId, ref: "Class", required: true },
  studentId:      { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  studentEmail:   { type: String },
  attemptNumber:  { type: Number, required: true },   // lần thứ mấy (1, 2, 3...)
  answers:        { type: [Number], required: true },  // -1 = bỏ qua / chưa chọn
  results:        { type: [ResultSchema] },
  score:          { type: Number, required: true },
  total:          { type: Number, required: true },
  timeTaken:      { type: Number, default: 0 },        // giây
  // "completed" = nộp bình thường
  // "abandoned" = thoát giữa chừng / hết giờ — KHÔNG tính vào lần đã dùng
  status:         { type: String, enum: ["completed", "abandoned"], default: "completed" },
}, { timestamps: true });

// Cho phép nhiều lần làm — index theo (quizId, studentId, attemptNumber)
QuizAttemptSchema.index({ quizId: 1, studentId: 1, attemptNumber: 1 }, { unique: true });

module.exports = mongoose.models.QuizAttempt || mongoose.model("QuizAttempt", QuizAttemptSchema);