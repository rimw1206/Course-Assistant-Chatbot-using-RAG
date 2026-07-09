const { isTeachingClass, isEnrolledInClass, checkClassAccess } = require("../utils/class-access");
const ChatSession = require("../models/ChatSession");
const Class = require("../models/Class");
const Quiz = require("../models/Quiz");

const requireClassExists = async (req, res, next) => {
  try {
    const exists = await Class.exists({ _id: req.params.classId });
    if (!exists) return res.status(404).json({ message: "Không tìm thấy lớp học." });
    next();
  } catch { 
    res.status(500).json({ message: "Lỗi server" }); 
  }
};

const requireClassAccess = async (req, res, next) => {
  try {
    const { classId } = req.params;
    const hasAccess = await checkClassAccess(req.user, classId);
    
    if (!hasAccess) {
      return res.status(403).json({ message: "Không có quyền truy cập lớp học này." });
    }
    next();
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

const requireTeacherOfClass = async (req, res, next) => {
  try {
    const { classId } = req.params;
    const user = req.user;
    
    if (user.role === "admin") return next();
    
    if (user.role !== "teacher") {
      return res.status(403).json({ message: "Chỉ giảng viên mới có quyền." });
    }
    
    if (!await isTeachingClass(user, classId)) {
      return res.status(403).json({ message: "Bạn không dạy lớp này." });
    }
    
    next();
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

const requireSessionAccess = async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    const session = await ChatSession.findById(sessionId);
    
    if (!session || !session.isActive) {
      return res.status(404).json({ message: "Không tìm thấy phiên chat." });
    }

    if (req.user.role !== "admin" && String(session.userId) !== String(req.user._id)) {
      return res.status(403).json({ message: "Không có quyền truy cập phiên chat này." });
    }

    const hasAccess = await checkClassAccess(req.user, session.classId);
    if (!hasAccess) {
      return res.status(403).json({ message: "Không có quyền truy cập lớp học của phiên chat." });
    }

    req.chatSession = session;
    next();
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

const requireTeacherOfQuiz = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.quizId);
    if (!quiz) return res.status(404).json({ message: "Không tìm thấy quiz." });
    
    if (req.user.role !== "admin") {
      if (req.user.role !== "teacher") {
        return res.status(403).json({ message: "Chỉ giảng viên mới có quyền truy cập." });
      }
      if (!await isTeachingClass(req.user, quiz.classId)) {
        return res.status(403).json({ message: "Bạn không dạy lớp này." });
      }
    }
    
    req.quiz = quiz;
    next();
  } catch { 
    res.status(500).json({ message: "Lỗi server" }); 
  }
};

module.exports = {
  requireClassExists,
  requireClassAccess,
  requireTeacherOfClass,
  requireSessionAccess,
  requireTeacherOfQuiz,
};
