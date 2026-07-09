const express = require("express");
const router = express.Router();
const { protect, teacherOnly } = require("../middlewares/auth.middleware");
const { requireClassAccess, requireTeacherOfClass, requireTeacherOfQuiz } = require("../middlewares/access.middleware");
const ctrl = require("../controllers/quiz.controller");

router.post("/classes/:classId/quizzes/generate", protect, teacherOnly, requireTeacherOfClass, ctrl.generateQuiz);
router.post("/classes/:classId/quizzes", protect, teacherOnly, requireTeacherOfClass, ctrl.createQuiz);
router.get("/classes/:classId/quizzes", protect, requireClassAccess, ctrl.listQuizzes);

router.get("/quizzes/:quizId", protect, ctrl.getQuiz);
router.put("/quizzes/:quizId", protect, teacherOnly, requireTeacherOfQuiz, ctrl.updateQuiz);
router.patch("/quizzes/:quizId/publish", protect, teacherOnly, requireTeacherOfQuiz, ctrl.togglePublish);
router.delete("/quizzes/:quizId", protect, teacherOnly, requireTeacherOfQuiz, ctrl.deleteQuiz);

router.post("/quizzes/:quizId/start", protect, ctrl.startQuiz);
router.post("/quizzes/:quizId/attempts", protect, ctrl.submitAttempt);
router.get("/quizzes/:quizId/my-attempts", protect, ctrl.getMyAttempts);

router.get("/quizzes/:quizId/attempts", protect, teacherOnly, requireTeacherOfQuiz, ctrl.getAllAttempts);
router.get("/classes/:classId/quiz-stats", protect, teacherOnly, requireTeacherOfClass, ctrl.getClassQuizStats);

module.exports = router;