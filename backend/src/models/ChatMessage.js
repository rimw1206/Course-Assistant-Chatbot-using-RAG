const mongoose = require("mongoose");

const chatMessageSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ChatSession",
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    // Dành riêng cho RAG: Lưu các đoạn tài liệu mà AI đã tham khảo
    metadata: {
      sources: [{
        documentId: { type: mongoose.Schema.Types.ObjectId, ref: "Document" },
        pageNumber: Number,
      }],
      modelUsed: String,
    },
  },
  {
    timestamps: true,
    collection: "chat_messages",
  }
);

// Index để load lịch sử tin nhắn theo thứ tự thời gian trong một phiên
chatMessageSchema.index({ sessionId: 1, createdAt: 1 });

module.exports = mongoose.model("ChatMessage", chatMessageSchema);