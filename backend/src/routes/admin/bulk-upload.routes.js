const express    = require("express");
const multer     = require("multer");
const XLSX       = require("xlsx");
const { protect, adminOnly } = require("../../middlewares/auth.middleware");
const Course     = require("../../models/Course");
const Class      = require("../../models/Class");
const Enrollment = require("../../models/Enrollment");
const Teaching   = require("../../models/Teaching");
const User       = require("../../models/User");
const Whitelist  = require("../../models/Whitelist");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.includes("spreadsheet") || file.mimetype.includes("excel") || file.originalname.match(/\.xlsx?$/i))
      cb(null, true);
    else cb(new Error("Chỉ chấp nhận file Excel (.xlsx / .xls)"));
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

const parseSheetData = (buffer, sheetName) => {
  const wb = XLSX.read(buffer, { type: "buffer" });
  const sheet = wb.Sheets[sheetName];
  if (!sheet) return null;
  return XLSX.utils.sheet_to_json(sheet, { defval: "" });
};

const normalizeRole = (raw) => {
  const r = raw.toString().trim().toLowerCase();
  if (["student","sv","sinhvien","sinh viên"].includes(r)) return "student";
  if (["teacher","gv","giangvien","giảng viên","lecturer"].includes(r)) return "teacher";
  return null;
};

// POST /api/admin/data/bulk-upload
router.post("/bulk-upload", protect, adminOnly, upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "Không có file được gửi lên" });

    const wb = XLSX.read(req.file.buffer, { type: "buffer" });
    const sheetNames = wb.SheetNames;
    if (!["Courses","Classes","Members"].every(s => sheetNames.includes(s))) {
      return res.status(400).json({
        message: "File Excel phải có 3 sheets: Courses, Classes, Members",
        foundSheets: sheetNames,
      });
    }

    const result = {
      courses: { inserted: 0, updated: 0, skipped: 0, total: 0, errors: [] },
      classes: { inserted: 0, updated: 0, skipped: 0, total: 0, errors: [] },
      members: { inserted: 0, updated: 0, skipped: 0, total: 0, errors: [] },
    };
    const allErrors = [];
    const pushError = (bucket, message) => {
      result[bucket].errors.push(message);
      allErrors.push(`[${bucket}] ${message}`);
    };

    // ── PHASE A: Parse + normalize ─────────────────────────
    const courseRows = parseSheetData(req.file.buffer, "Courses") || [];
    const classRows  = parseSheetData(req.file.buffer, "Classes") || [];
    const memberRows = parseSheetData(req.file.buffer, "Members") || [];

    result.courses.total = courseRows.length;
    result.classes.total = classRows.length;
    result.members.total = memberRows.length;

    const courseItems = courseRows.map((row, idx) => ({
      line: idx + 2,
      code: (row.code || row.Code || row["Mã môn"] || "").toString().trim().toUpperCase(),
      name: (row.name || row.Name || row["Tên môn"] || row["Tên môn học"] || "").toString().trim(),
      description: (row.description || row.Description || row["Mô tả"] || "").toString().trim(),
    }));
    const classItems = classRows.map((row, idx) => ({
      line: idx + 2,
      courseCode: (row.courseCode || row.CourseCode || row["Mã môn"] || "").toString().trim().toUpperCase(),
      code:       (row.code || row.Code || row["Mã lớp"] || "").toString().trim().toUpperCase(),
      name:       (row.name || row.Name || row["Tên lớp"] || "").toString().trim(),
      semester:   (row.semester || row.Semester || row["Học kỳ"] || "").toString().trim(),
    }));
    const memberItems = memberRows.map((row, idx) => ({
      line:       idx + 2,
      courseCode: (row.courseCode || row.CourseCode || row["Mã môn"] || "").toString().trim().toUpperCase(),
      classCode:  (row.classCode || row.ClassCode || row["Mã lớp"] || "").toString().trim().toUpperCase(),
      email:      (row.email || row.Email || "").toString().trim().toLowerCase(),
    }));

    // ── PHASE A.1: Required field validation ────────────────
    const invalidCourseLines = new Set();
    const invalidClassLines  = new Set();
    const invalidMemberLines = new Set();

    courseItems.forEach(item => {
      if (!item.code) { pushError("courses", `Dòng ${item.line}: Mã môn trống`); invalidCourseLines.add(item.line); }
      if (!item.name) { pushError("courses", `Dòng ${item.line}: Tên môn trống`); invalidCourseLines.add(item.line); }
    });
    classItems.forEach(item => {
      if (!item.courseCode) { pushError("classes", `Dòng ${item.line}: Mã môn trống`); invalidClassLines.add(item.line); }
      if (!item.code)       { pushError("classes", `Dòng ${item.line}: Mã lớp trống`); invalidClassLines.add(item.line); }
    });
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    memberItems.forEach(item => {
      if (!item.classCode) { pushError("members", `Dòng ${item.line}: Mã lớp trống`); invalidMemberLines.add(item.line); }
      if (!item.email) { pushError("members", `Dòng ${item.line}: Email trống`); invalidMemberLines.add(item.line); }
      else if (!emailRegex.test(item.email)) { pushError("members", `Dòng ${item.line}: Email không hợp lệ`); invalidMemberLines.add(item.line); }
    });

    // ── PHASE A.2: Duplicate in-file validation ─────────────
    const courseDup = new Map();
    courseItems.forEach(item => {
      if (!item.code) return;
      if (!courseDup.has(item.code)) courseDup.set(item.code, []);
      courseDup.get(item.code).push(item);
    });
    for (const [code, items] of courseDup.entries()) {
      if (items.length <= 1) continue;
      items.forEach(item => { pushError("courses", `Dòng ${item.line}: Trùng mã môn "${code}" trong file`); invalidCourseLines.add(item.line); });
    }

    const classDup = new Map();
    classItems.forEach(item => {
      if (!item.courseCode || !item.code) return;
      const key = `${item.courseCode}::${item.code}`;
      if (!classDup.has(key)) classDup.set(key, []);
      classDup.get(key).push(item);
    });
    for (const [key, items] of classDup.entries()) {
      if (items.length <= 1) continue;
      items.forEach(item => { pushError("classes", `Dòng ${item.line}: Trùng lớp "${key}" trong file`); invalidClassLines.add(item.line); });
    }

    const memberDup = new Map();
    memberItems.forEach(item => {
      if (!item.classCode || !item.email) return;
      const classKey = item.courseCode ? `${item.courseCode}::${item.classCode}` : item.classCode;
      const key = `${classKey}::${item.email}`;
      if (!memberDup.has(key)) memberDup.set(key, []);
      memberDup.get(key).push(item);
    });
    for (const [key, items] of memberDup.entries()) {
      if (items.length <= 1) continue;
      items.forEach(item => { pushError("members", `Dòng ${item.line}: Trùng thành viên "${key}" trong file`); invalidMemberLines.add(item.line); });
    }

    const validCourseItems    = courseItems.filter(item => !invalidCourseLines.has(item.line));
    const preValidClassItems  = classItems.filter(item => !invalidClassLines.has(item.line));
    const preValidMemberItems = memberItems.filter(item => !invalidMemberLines.has(item.line));

    // ── PHASE A.3: Cross-sheet + DB validation (read-only) ─
    const courseCodesNeeded = [...new Set([
      ...validCourseItems.map(item => item.code),
      ...preValidClassItems.map(item => item.courseCode),
    ])].filter(Boolean);
    const existingCourses = courseCodesNeeded.length
      ? await Course.find({ code: { $in: courseCodesNeeded } }).select("_id code").lean()
      : [];
    const existingCourseMap = new Map(existingCourses.map(c => [c.code, c]));
    const availableCourseCodes = new Set([...existingCourseMap.keys(), ...validCourseItems.map(item => item.code)]);

    preValidClassItems.forEach(item => {
      if (!availableCourseCodes.has(item.courseCode)) {
        pushError("classes", `Dòng ${item.line}: Mã môn "${item.courseCode}" không tồn tại`);
        invalidClassLines.add(item.line);
      }
    });
    const validClassItems = classItems.filter(item => !invalidClassLines.has(item.line));

    const validMemberEmails = [...new Set(preValidMemberItems.map(item => item.email))];
    const existingUsers = validMemberEmails.length
      ? await User.find({ email: { $in: validMemberEmails } }).select("_id email").lean()
      : [];
    const userMap = new Map(existingUsers.map(u => [u.email, u]));
    const whitelistRows = validMemberEmails.length
      ? await Whitelist.find({ email: { $in: validMemberEmails }, isActive: true }).select("email role").lean()
      : [];
    const whitelistRoleByEmail = new Map(
      whitelistRows
        .map(item => [item.email, normalizeRole(item.role)])
        .filter(([, role]) => ["student","teacher"].includes(role))
    );

    const memberClassCodes = [...new Set(preValidMemberItems.map(item => item.classCode))];
    const existingClassesByMemberCode = memberClassCodes.length
      ? await Class.find({ code: { $in: memberClassCodes } }).select("_id code courseId").lean()
      : [];
    const classCourseIds = [...new Set(existingClassesByMemberCode.map(item => String(item.courseId)))];
    const classCourses = classCourseIds.length
      ? await Course.find({ _id: { $in: classCourseIds } }).select("_id code").lean()
      : [];
    const classCourseCodeById = new Map(classCourses.map(c => [String(c._id), c.code]));

    const candidateClassKeysByCode = new Map();
    const addCandidate = (classCode, key) => {
      if (!candidateClassKeysByCode.has(classCode)) candidateClassKeysByCode.set(classCode, new Set());
      candidateClassKeysByCode.get(classCode).add(key);
    };
    existingClassesByMemberCode.forEach(cls => {
      const cCode = classCourseCodeById.get(String(cls.courseId));
      if (cCode) addCandidate(cls.code, `${cCode}::${cls.code}`);
    });
    validClassItems.forEach(cls => addCandidate(cls.code, `${cls.courseCode}::${cls.code}`));

    preValidMemberItems.forEach(item => {
      if (!whitelistRoleByEmail.has(item.email)) {
        pushError("members", `Dòng ${item.line}: Email "${item.email}" chưa có trong whitelist`);
        invalidMemberLines.add(item.line);
      }
      if (item.courseCode) {
        const compositeKey = `${item.courseCode}::${item.classCode}`;
        const classCandidates = candidateClassKeysByCode.get(item.classCode);
        if (!classCandidates?.has(compositeKey)) {
          pushError("members", `Dòng ${item.line}: Không tìm thấy lớp "${item.classCode}" thuộc môn "${item.courseCode}"`);
          invalidMemberLines.add(item.line);
        }
      } else {
        const classCandidates = candidateClassKeysByCode.get(item.classCode);
        const candidateCount = classCandidates ? classCandidates.size : 0;
        if (candidateCount === 0) {
          pushError("members", `Dòng ${item.line}: Mã lớp "${item.classCode}" không tồn tại`);
          invalidMemberLines.add(item.line);
        } else if (candidateCount > 1) {
          pushError("members", `Dòng ${item.line}: Mã lớp "${item.classCode}" không định danh duy nhất, vui lòng thêm cột courseCode/Mã môn trong sheet Members`);
          invalidMemberLines.add(item.line);
        }
      }
    });

    const validMemberItems = memberItems.filter(item => !invalidMemberLines.has(item.line));

    if (allErrors.length > 0) {
      return res.status(400).json({ message: "Upload thất bại: dữ liệu không hợp lệ", hasErrors: true, errors: allErrors, ...result });
    }

    // ── PHASE B: Commit DB writes ────────────────────────────
    const courseOps = validCourseItems.map(item => ({
      updateOne: {
        filter: { code: item.code },
        update: { $set: { name: item.name, description: item.description }, $setOnInsert: { code: item.code, createdBy: req.user?.id || null } },
        upsert: true,
      },
    }));
    if (courseOps.length) {
      const wr = await Course.bulkWrite(courseOps);
      result.courses.inserted = wr.upsertedCount || 0;
      result.courses.updated  = wr.modifiedCount || 0;
    }

    const classCourseCodes = [...new Set(validClassItems.map(item => item.courseCode))];
    const classCoursesResolved = classCourseCodes.length
      ? await Course.find({ code: { $in: classCourseCodes } }).select("_id code").lean()
      : [];
    const courseIdByCode = new Map(classCoursesResolved.map(c => [c.code, c._id]));

    const classOps = validClassItems.map(item => {
      const courseId = courseIdByCode.get(item.courseCode);
      if (!courseId) throw new Error(`Không thể resolve mã môn "${item.courseCode}" ở bước commit`);
      return {
        updateOne: {
          filter: { courseId, code: item.code },
          update: { $set: { name: item.name, semester: item.semester }, $setOnInsert: { courseId, code: item.code, createdBy: req.user?.id || null } },
          upsert: true,
        },
      };
    });
    if (classOps.length) {
      const wr = await Class.bulkWrite(classOps);
      result.classes.inserted = wr.upsertedCount || 0;
      result.classes.updated  = wr.modifiedCount || 0;
    }

    const memberCodesForCommit = [...new Set(validMemberItems.map(item => item.classCode))];
    const classesForCommit = memberCodesForCommit.length
      ? await Class.find({ code: { $in: memberCodesForCommit } }).select("_id code courseId").lean()
      : [];
    const commitCourseIds = [...new Set(classesForCommit.map(item => String(item.courseId)))];
    const commitCourses = commitCourseIds.length
      ? await Course.find({ _id: { $in: commitCourseIds } }).select("_id code").lean()
      : [];
    const commitCourseCodeById = new Map(commitCourses.map(c => [String(c._id), c.code]));

    const classIdByCompositeKey = new Map();
    const classKeysByCode = new Map();
    const classById = new Map();
    classesForCommit.forEach(cls => {
      const courseCode = commitCourseCodeById.get(String(cls.courseId));
      if (!courseCode) return;
      const key = `${courseCode}::${cls.code}`;
      classIdByCompositeKey.set(key, cls._id);
      classById.set(String(cls._id), cls);
      if (!classKeysByCode.has(cls.code)) classKeysByCode.set(cls.code, new Set());
      classKeysByCode.get(cls.code).add(key);
    });

    const enrollmentOps = [];
    const teachingOps   = [];
    validMemberItems.forEach(item => {
      let compositeKey;
      if (item.courseCode) {
        compositeKey = `${item.courseCode}::${item.classCode}`;
        if (!classIdByCompositeKey.has(compositeKey))
          throw new Error(`Không thể resolve lớp "${item.classCode}" của môn "${item.courseCode}" ở bước commit`);
      } else {
        const keys = classKeysByCode.get(item.classCode);
        if (!keys || keys.size !== 1) throw new Error(`Không thể resolve duy nhất mã lớp "${item.classCode}" ở bước commit`);
        compositeKey = [...keys][0];
      }
      const classId  = classIdByCompositeKey.get(compositeKey);
      const classDoc = classById.get(String(classId));
      const user     = userMap.get(item.email);
      const role     = whitelistRoleByEmail.get(item.email);
      if (!classId) throw new Error(`Không thể xác định lớp cho dòng ${item.line}`);
      if (!role)    throw new Error(`Không thể xác định quyền (role) cho email "${item.email}" ở dòng ${item.line}`);
      const userId = user?._id || null;

      if (role === "student") {
        enrollmentOps.push({ updateOne: { filter: { email: item.email, classId }, update: { $set: { email: item.email, classId, studentId: userId, addedBy: req.user?.email || null } }, upsert: true } });
      } else {
        teachingOps.push({ updateOne: { filter: { email: item.email, classId }, update: { $set: { email: item.email, classId, courseId: classDoc?.courseId || null, teacherId: userId, addedBy: req.user?.email || null } }, upsert: true } });
      }
    });

    let memberInserted = 0, memberUpdated = 0;
    if (enrollmentOps.length) { const wr = await Enrollment.bulkWrite(enrollmentOps); memberInserted += wr.upsertedCount || 0; memberUpdated += wr.modifiedCount || 0; }
    if (teachingOps.length)   { const wr = await Teaching.bulkWrite(teachingOps);    memberInserted += wr.upsertedCount || 0; memberUpdated += wr.modifiedCount || 0; }
    result.members.inserted = memberInserted;
    result.members.updated  = memberUpdated;

    return res.status(200).json({ message: "Upload thành công", hasErrors: false, errors: [], ...result });
  } catch (err) {
    res.status(500).json({ message: "Lỗi xử lý file: " + err.message });
  }
});

module.exports = router;