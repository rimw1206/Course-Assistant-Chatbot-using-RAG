/**
 * seedDemo.js — Seed sandbox data for demo/testing purposes.
 * Idempotent: Safe to run multiple times (uses upsert).
 * Auto-runs on backend startup via npm start.
 */
const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const User = require("../src/models/User");
const Course = require("../src/models/Course");
const Class = require("../src/models/Class");
const Teaching = require("../src/models/Teaching");
const Enrollment = require("../src/models/Enrollment");
const Whitelist = require("../src/models/Whitelist");

const DEMO_USERS = [
  { email: "admin@demo.com",   name: "Admin Demo",   role: "admin" },
  { email: "teacher@demo.com", name: "Giảng viên Demo", role: "teacher" },
  { email: "student@demo.com", name: "Sinh viên Demo",  role: "student" },
];

const DEMO_COURSE = {
  code: "DEMO_AI101",
  name: "Nhập môn RAG & AI Workflow (Demo)",
  description: "Môn học mẫu phục vụ mục đích kiểm thử hệ thống.",
};

const DEMO_CLASS = {
  code: "AI_101",
  name: "Lớp Demo — HK1/2026",
  semester: "HK1-2026",
};

async function seed() {
  const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!MONGO_URI) {
    console.error("❌ [Seed] MONGO_URI (hoặc MONGODB_URI) không tìm thấy trong .env");
    process.exit(1);
  }

  try {
    await mongoose.connect(MONGO_URI);
    console.log("🌱 [Seed] Kết nối MongoDB thành công. Bắt đầu seed dữ liệu demo...");

    // 1. Upsert 3 demo users
    const upsertedUsers = {};
    for (const u of DEMO_USERS) {
      const user = await User.findOneAndUpdate(
        { email: u.email },
        { $set: { name: u.name, role: u.role, isActive: true, googleId: `demo_google_id_${u.role}` } },
        { upsert: true, new: true }
      );
      upsertedUsers[u.role] = user;
      console.log(`  ✅ User: ${u.email} (${u.role})`);
    }

    // 2. Upsert Whitelist entries for teacher & student
    for (const role of ["teacher", "student"]) {
      const email = `${role}@demo.com`;
      await Whitelist.findOneAndUpdate(
        { email },
        { $set: { role, isActive: true } },
        { upsert: true, new: true }
      );
    }

    // 3. Upsert demo Course (created by admin)
    const course = await Course.findOneAndUpdate(
      { code: DEMO_COURSE.code },
      { $set: { ...DEMO_COURSE, createdBy: upsertedUsers.admin._id } },
      { upsert: true, new: true }
    );
    console.log(`  ✅ Course: ${course.name} [${course.code}]`);

    // 4. Upsert demo Class
    const cls = await Class.findOneAndUpdate(
      { courseId: course._id, code: DEMO_CLASS.code },
      { $set: { ...DEMO_CLASS, courseId: course._id, createdBy: upsertedUsers.admin._id } },
      { upsert: true, new: true }
    );
    console.log(`  ✅ Class: ${cls.name} [${cls.code}]`);

    // 5. Upsert Teaching — teacher dạy lớp demo
    await Teaching.findOneAndUpdate(
      { email: "teacher@demo.com", classId: cls._id },
      {
        $set: {
          email: "teacher@demo.com",
          classId: cls._id,
          courseId: course._id,
          teacherId: upsertedUsers.teacher._id,
          addedBy: "seed",
        },
      },
      { upsert: true, new: true }
    );
    console.log("  ✅ Teaching: teacher@demo.com → AI_101");

    // 6. Upsert Enrollment — student học lớp demo
    await Enrollment.findOneAndUpdate(
      { email: "student@demo.com", classId: cls._id },
      {
        $set: {
          email: "student@demo.com",
          classId: cls._id,
          studentId: upsertedUsers.student._id,
          addedBy: "seed",
        },
      },
      { upsert: true, new: true }
    );
    console.log("  ✅ Enrollment: student@demo.com → AI_101");

    console.log("🎉 [Seed] Hoàn tất! Dữ liệu demo đã sẵn sàng.\n");
  } catch (err) {
    console.error("❌ [Seed] Lỗi khi seed dữ liệu:", err.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

seed();
