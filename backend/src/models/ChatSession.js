const mongoose = require("mongoose");

const chatSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: "Cuộc hội thoại mới",
    },
    lastMessage: {
      type: String,
      default: "",
    },
    // Hybrid Memory: bản tóm tắt nén của các tin nhắn cũ trong phiên này
    summary: {
      type: String,
      default: "",
    },
    // Số lượng tin nhắn đã được nén vào summary (để tính ngưỡng nén tiếp theo)
    summarizedCount: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: "chat_sessions",
  }
);

chatSessionSchema.index({ userId: 1, classId: 1, updatedAt: -1 });

module.exports = mongoose.model("ChatSession", chatSessionSchema);