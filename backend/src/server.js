const express = require("express");
const cors = require("cors");
const session = require("express-session");
const passport = require("./config/passport");
const connectDB = require("./config/database");

const authRoutes     = require("./routes/auth.routes");
const adminRoutes    = require("./routes/admin/index");  // ← đổi dòng này
const chatRoutes     = require("./routes/chat.routes");
const userRouter     = require("./routes/user.routes");
const documentRouter = require("./routes/document.routes");
const quizRouter     = require("./routes/quiz.routes");

const app = express();

connectDB();

// Import models so Mongoose registers schemas before routes run
require("./models/User");
require("./models/Whitelist");
require("./models/Course");
require("./models/Enrollment");
require("./models/Teaching");
require("./models/Class");
require("./models/Document");
require("./models/ChatSession");
require("./models/ChatMessage");
require("./models/Quiz");
require("./models/QuizAttempt");

app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true,
}));
app.use(express.json());
app.use(session({
  secret: process.env.JWT_SECRET || "dev-secret",
  resave: false,
  saveUninitialized: false,
}));
app.use(passport.initialize());
app.use(passport.session());

// Routes
app.use("/api/auth",  authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api",       chatRoutes);
app.use("/api",       userRouter);
app.use("/api",       documentRouter);
app.use("/api",       quizRouter);

// Internal endpoints (cho python-service — không qua /admin)
const internalRoutes = require("./routes/admin/internal.routes");
app.use("/api/internal", internalRoutes);

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

app.use((err, _req, res, _next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({ message: err.message || "Internal server error" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));