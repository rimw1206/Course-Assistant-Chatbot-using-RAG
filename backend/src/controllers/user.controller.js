const Enrollment = require("../models/Enrollment");
const Teaching = require("../models/Teaching");
const Class = require("../models/Class");
const Course = require("../models/Course");

exports.getMyClasses = async (req, res) => {
  try {
    const user = req.user;
    const email = user.email.toLowerCase();

    if (user.role === "student") {
      const enrollments = await Enrollment.find({ email }).lean();
      if (!enrollments.length) return res.json({ classes: [], role: "student" });

      const classIds = enrollments.map(e => e.classId);
      const classes = await Class.find({ _id: { $in: classIds } }).lean();

      const courseIds = [...new Set(classes.map(c => c.courseId.toString()))];
      const courses = await Course.find({ _id: { $in: courseIds } }).lean();
      const courseMap = Object.fromEntries(courses.map(c => [c._id.toString(), c]));

      const result = await Promise.all(classes.map(async cls => {
        const course = courseMap[cls.courseId.toString()] || {};
        const teachingRec = await Teaching.findOne({ classId: cls._id }).populate("teacherId", "name").lean();
        const teacherName = teachingRec?.teacherId?.name || teachingRec?.email || "—";

        return {
          id: cls._id.toString(),
          classCode: cls.code,
          className: cls.name || "",
          semester: cls.semester || "",
          courseCode: course.code || "",
          courseName: course.name || "",
          teacherName,
        };
      }));

      return res.json({ classes: result, role: "student" });
    }

    if (user.role === "teacher") {
      const teachings = await Teaching.find({ email }).lean();
      if (!teachings.length) return res.json({ classes: [], role: "teacher" });

      const classIds = teachings.map(t => t.classId);
      const classes = await Class.find({ _id: { $in: classIds } }).lean();

      const courseIds = [...new Set(classes.map(c => c.courseId.toString()))];
      const courses = await Course.find({ _id: { $in: courseIds } }).lean();
      const courseMap = Object.fromEntries(courses.map(c => [c._id.toString(), c]));

      const result = await Promise.all(classes.map(async cls => {
        const course = courseMap[cls.courseId.toString()] || {};
        const studentCount = await Enrollment.countDocuments({ classId: cls._id });

        return {
          id: cls._id.toString(),
          classCode: cls.code,
          className: cls.name || "",
          semester: cls.semester || "",
          courseCode: course.code || "",
          courseName: course.name || "",
          studentCount,
        };
      }));

      return res.json({ classes: result, role: "teacher" });
    }

    res.json({ classes: [], role: user.role });
  } catch (err) {
    console.error("[my/classes]", err);
    res.status(500).json({ message: "Lỗi server" });
  }
};
