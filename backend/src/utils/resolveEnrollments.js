// utils/resolveEnrollments.js
// Gọi sau khi user đăng nhập lần đầu (hoặc mỗi lần login) để điền userId
// vào các Enrollment/Teaching đã được add bằng email trước đó.

const Enrollment = require("../models/Enrollment");
const Teaching   = require("../models/Teaching");

const resolveEnrollments = async (user) => {
  try {
    const email = user.email?.toLowerCase();
    if (!email) return;

    // Điền studentId cho tất cả enrollment có email này mà chưa có studentId
    await Enrollment.updateMany(
      { email, studentId: null },
      { $set: { studentId: user._id } }
    );

    // Điền teacherId cho tất cả teaching có email này mà chưa có teacherId
    await Teaching.updateMany(
      { email, teacherId: null },
      { $set: { teacherId: user._id } }
    );
  } catch (err) {
    // Không throw — chỉ log, không làm gián đoạn login
    console.error("[resolveEnrollments]", err.message);
  }
};

module.exports = resolveEnrollments;