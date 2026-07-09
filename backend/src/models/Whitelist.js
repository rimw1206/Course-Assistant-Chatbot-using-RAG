const mongoose = require("mongoose");

const whitelistSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    role: {
      type: String,
      enum: ["student", "teacher"],
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    addedBy: {
      type: String, // admin email
      default: "admin",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Whitelist", whitelistSchema);