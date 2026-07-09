const ChatSession = require("../models/ChatSession");
const ChatMessage = require("../models/ChatMessage");
const Document = require("../models/Document");
const chatService = require("../services/chat.service");
const pythonService = require("../services/python.service");

exports.listSessions = async (req, res) => {
  try {
    const sessions = await ChatSession.find({
      classId: req.params.classId,
      userId: req.user._id,
      isActive: true,
    }).sort({ updatedAt: -1 }).lean();

    res.json({ sessions: sessions.map(chatService.toClientSession) });
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

exports.createSession = async (req, res) => {
  try {
    const { title = "Cuoc hoi thoai moi" } = req.body || {};
    const session = await ChatSession.create({
      classId: req.params.classId,
      userId: req.user._id,
      title: String(title || "Cuoc hoi thoai moi").trim() || "Cuoc hoi thoai moi",
      lastMessage: "",
      isActive: true,
    });

    const assistantMsg = await ChatMessage.create({
      sessionId: session._id,
      role: "assistant",
      content: chatService.DEFAULT_ASSISTANT_TEXT,
    });

    session.lastMessage = assistantMsg.content;
    await session.save();

    res.status(201).json({
      session: chatService.toClientSession(session),
      firstMessage: chatService.toClientMessage(assistantMsg),
    });
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

exports.updateSession = async (req, res) => {
  try {
    const title = String(req.body?.title || "").trim();
    if (!title) return res.status(400).json({ message: "Tiêu đề không được để trống." });

    req.chatSession.title = title;
    req.chatSession.updatedAt = new Date();
    await req.chatSession.save();

    res.json({ session: chatService.toClientSession(req.chatSession) });
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

exports.deleteSession = async (req, res) => {
  try {
    req.chatSession.isActive = false;
    req.chatSession.updatedAt = new Date();
    await req.chatSession.save();
    res.json({ message: "Đã xoá phiên chat." });
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

exports.getMessages = async (req, res) => {
  try {
    const messages = await ChatMessage.find({ sessionId: req.chatSession._id })
      .sort({ createdAt: 1 })
      .populate("metadata.sources.documentId", "originalName")
      .lean();

    res.json({ messages: messages.map(chatService.toClientMessage) });
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

exports.postMessage = async (req, res) => {
  try {
    const role = req.body?.role;
    const content = String(req.body?.content || "").trim();
    const metadata = req.body?.metadata || {};

    if (!["user", "assistant"].includes(role)) {
      return res.status(400).json({ message: "role phải là user hoặc assistant." });
    }
    if (!content) return res.status(400).json({ message: "Nội dung không được để trống." });

    const saved = await chatService.appendMessage(req.chatSession, role, content, metadata);
    const populated = await ChatMessage.findById(saved._id)
      .populate("metadata.sources.documentId", "originalName")
      .lean();

    res.status(201).json({ message: chatService.toClientMessage(populated) });
  } catch {
    res.status(500).json({ message: "Lỗi server" });
  }
};

exports.chat = async (req, res) => {
  console.warn("[DEPRECATED] Endpoint /chat is deprecated. Please use /chat-stream instead.");
  try {
    const text = String(req.body?.message || "").trim();
    if (!text) return res.status(400).json({ message: "message không được để trống." });

    const history = await chatService.loadRecentHistory(req.chatSession._id);
    const userMsg = await chatService.appendMessage(req.chatSession, "user", text);

    if (!process.env.PYTHON_SERVICE_URL) {
      const fallback = await chatService.appendMessage(req.chatSession, "assistant", "Xin lỗi, hệ thống AI chưa được cấu hình.", {});
      return res.status(500).json({
        message: "Python service chưa được cấu hình.",
        userMessage: chatService.toClientMessage(userMsg),
        assistantMessage: chatService.toClientMessage(fallback),
      });
    }

    const payload = chatService.buildPythonChatPayload({
      message: text,
      classId: req.body?.classId || req.chatSession.classId,
      collectionName: req.body?.collectionName || process.env.RAG_COLLECTION_NAME || "course_materials",
      modelName: req.body?.modelName,
      history,
      sessionId: req.chatSession._id,
      userId: req.user?._id,
      summary: req.chatSession.summary,
      summarizedCount: req.chatSession.summarizedCount,
      docId: req.body?.docId || "",
    });

    const data = await pythonService.chatSync(payload);
    
    const aiText = String(data.response || "").trim() || "Xin lỗi, em chưa lấy được câu trả lời.";
    const aiSources = Array.isArray(data.sources) ? data.sources : [];

    const docs = await Document.find({ classId: req.chatSession.classId }).select("_id originalName storedName").lean();
    const docByNameMap = chatService.buildDocByNameMap(docs);

    const metadataSources = chatService.mapSourcesToDocuments(aiSources, docByNameMap);

    const assistantSaved = await chatService.appendMessage(req.chatSession, "assistant", aiText, {
      sources: metadataSources,
      modelUsed: data.model || req.body?.modelName || "",
    });

    const assistantPopulated = await ChatMessage.findById(assistantSaved._id)
      .populate("metadata.sources.documentId", "originalName")
      .lean();

    res.json({
      userMessage: chatService.toClientMessage(userMsg.toObject()),
      assistantMessage: {
        ...chatService.toClientMessage(assistantPopulated),
        sources: chatService.enrichSources(aiSources, docByNameMap),
      },
      session: chatService.toClientSession(req.chatSession),
    });
  } catch (err) {
    const isAbort = err?.name === "AbortError";
    const fallback = await chatService.appendMessage(req.chatSession, "assistant", isAbort ? "Xin lỗi, kết nối AI quá lâu. Vui lòng thử lại." : "Xin lỗi, đã xảy ra lỗi khi kết nối AI Server.", {});
    res.status(500).json({
      message: isAbort ? "Timeout kết nối AI." : (err.message || "Lỗi server"),
      assistantMessage: chatService.toClientMessage(fallback.toObject()),
    });
  }
};

exports.chatStream = async (req, res) => {
  try {
    const text = String(req.body?.message || "").trim();
    if (!text) return res.status(400).json({ message: "message không được để trống." });

    const history = await chatService.loadRecentHistory(req.chatSession._id);
    const userMsg = await chatService.appendMessage(req.chatSession, "user", text);

    const pythonUrl = process.env.PYTHON_SERVICE_URL;
    if (!pythonUrl) {
      return res.status(500).json({ message: "Python service chưa được cấu hình." });
    }

    const payload = chatService.buildPythonChatPayload({
      message: text,
      classId: req.body?.classId || req.chatSession.classId,
      collectionName: req.body?.collectionName || process.env.RAG_COLLECTION_NAME || "course_materials",
      modelName: req.body?.modelName,
      history,
      sessionId: req.chatSession._id,
      userId: req.user?._id,
      summary: req.chatSession.summary,
      summarizedCount: req.chatSession.summarizedCount,
      docId: req.body?.docId || "",
    });

    const response = await fetch(`${pythonUrl}/chat-stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) throw new Error(`Python service error: ${response.status}`);

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    res.write(`data: ${JSON.stringify({ type: 'init', userMessage: chatService.toClientMessage(userMsg.toObject()) })}\n\n`);

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    let aiText = "";
    let aiSources = [];
    
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunkStr = decoder.decode(value, { stream: true });
      res.write(chunkStr); 

      const lines = chunkStr.split("\n");
      for (const line of lines) {
        if (line.startsWith("data: ") && !line.includes("[DONE]")) {
          try {
            const data = JSON.parse(line.slice(6));
            if (data.type === "token" && data.content) aiText += data.content;
            else if (data.type === "sources" && data.sources) aiSources = data.sources;
          } catch (e) {}
        }
      }
    }

    const docs = await Document.find({ classId: req.chatSession.classId }).select("_id originalName storedName").lean();
    const docByNameMap = chatService.buildDocByNameMap(docs);
    const metadataSources = chatService.mapSourcesToDocuments(aiSources, docByNameMap);

    await chatService.appendMessage(req.chatSession, "assistant", aiText || "Xin lỗi, em chưa lấy được câu trả lời.", {
      sources: metadataSources,
      modelUsed: req.body?.modelName || "",
    });

    res.end();
  } catch (err) {
    console.error("Chat Stream Error:", err);
    const isAbort = err?.name === "AbortError";
    
    if (!res.headersSent) {
      try { await chatService.appendMessage(req.chatSession, "assistant", isAbort ? "Xin lỗi, kết nối AI quá lâu." : "Xin lỗi, đã xảy ra lỗi.", {}); } catch (_) {}
      res.status(isAbort ? 504 : 500).json({ message: isAbort ? "Timeout kết nối AI." : (err.message || "Lỗi server") });
    } else {
      res.write(`data: ${JSON.stringify({ type: "error", content: isAbort ? "Hết thời gian chờ phản hồi AI." : "Lỗi kết nối AI Server." })}\n\n`);
      res.end();
    }
  }
};

exports.updateSummary = async (req, res) => {
  try {
    const secret = req.headers["x-internal-secret"];
    if (!secret || secret !== process.env.INTERNAL_API_SECRET) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const { summary, summarizedCount } = req.body;
    if (typeof summary !== "string") {
      return res.status(400).json({ message: "summary must be a string" });
    }

    const session = await ChatSession.findByIdAndUpdate(
      req.params.sessionId,
      { summary, summarizedCount: summarizedCount ?? 0 },
      { new: true }
    );
    if (!session) return res.status(404).json({ message: "Session not found" });

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message || "Lỗi server" });
  }
};
