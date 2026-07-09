// models/Document.js
const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema(
  {
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
      index: true,
    },
    originalName: { type: String, required: true },   // "Slide_Chuong1.pdf"
    storedName:   { type: String, required: true },   // "uuid.pdf"  (on disk)
    mimetype:     { type: String, default: "" },
    size:         { type: Number, default: 0 },       // bytes
    uploadedBy:   { type: String, default: "admin" }, // email
    // RAG pipeline status — filled in later when python-service processes it
    status: {
      type: String,
      enum: ["pending", "processing", "ready", "error"],
      default: "pending",
    },
    errorMsg: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Document", documentSchema);