const Teaching = require("../models/Teaching");
const Enrollment = require("../models/Enrollment");
const Class = require("../models/Class");

const isTeachingClass = async (user, classId) => {
  return !!(await Teaching.findOne({
    classId,
    $or: [{ teacherId: user._id }, { email: user.email }],
  }));
};

const isEnrolledInClass = async (user, classId) => {
  return !!(await Enrollment.findOne({
    classId,
    $or: [{ studentId: user._id }, { email: user.email }],
  }));
};

const checkClassAccess = async (user, classId) => {
  if (user.role === "admin") return true;

  const cls = await Class.findById(classId).lean();
  if (!cls) return false;

  if (user.role === "teacher") {
    return isTeachingClass(user, classId);
  }
  
  if (user.role === "student") {
    return isEnrolledInClass(user, classId);
  }
  
  return false;
};

module.exports = {
  isTeachingClass,
  isEnrolledInClass,
  checkClassAccess,
};
