// models/Quiz.js
const mongoose = require("mongoose");

const QuestionSchema = new mongoose.Schema({
  question:    { type: String, required: true },
  options:     { type: [String], required: true, validate: v => v.length === 4 },
  answer:      { type: Number, required: true, min: 0, max: 3 },
  explanation: { type: String, default: "" },
}, { _id: false });

const QuizSchema = new mongoose.Schema({
  classId:     { type: mongoose.Schema.Types.ObjectId, ref: "Class", required: true, index: true },
  title:       { type: String, required: true, trim: true },
  topic:       { type: String, default: "", trim: true },
  difficulty:  { type: String, enum: ["easy", "medium", "hard"], default: "medium" },
  createdBy:   { type: String },
  sourceType:  { type: String, enum: ["ai", "manual"], default: "ai" },
  questions:   { type: [QuestionSchema], required: true },
  isPublished: { type: Boolean, default: false },

  // Giới hạn thời gian làm bài (giây). 0 = không giới hạn
  timeLimit:   { type: Number, default: 0, min: 0 },

  // Số lần tối đa được làm. 0 = không giới hạn
  maxAttempts: { type: Number, default: 1, min: 0 },

  // Điểm nào được ghi nhận khi làm nhiều lần
  scoreMode:   { type: String, enum: ["highest", "latest", "average"], default: "highest" },

  // Thời gian mở / đóng quiz. null = không giới hạn
  openAt:      { type: Date, default: null },
  closeAt:     { type: Date, default: null },

  // Cho phép sinh viên xem lại đáp án sau khi nộp bài không
  allowReview: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.models.Quiz || mongoose.model("Quiz", QuizSchema);