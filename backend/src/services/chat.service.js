const ChatMessage = require("../models/ChatMessage");

const MAX_HISTORY_MESSAGES = 10;
const DEFAULT_ASSISTANT_TEXT = "Xin chào, tôi có thể giúp gì cho bạn?";

async function loadRecentHistory(sessionId, limit = MAX_HISTORY_MESSAGES) {
  const rows = await ChatMessage.find({ sessionId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .select("role content")
    .lean();
  return rows.reverse().map(({ role, content }) => ({ role, content }));
}

function buildPythonChatPayload({
  message,
  classId,
  collectionName,
  modelName,
  history,
  sessionId,
  userId,
  summary,
  summarizedCount,
  docId,
}) {
  return {
    message,
    collection_name: collectionName,
    model_name: modelName || undefined,
    class_id: classId ? String(classId) : "",
    history: history || [],
    session_id: sessionId ? String(sessionId) : "",
    user_id: userId ? String(userId) : "",
    summary: typeof summary === "string" ? summary : "",
    summarized_count: Number.isFinite(Number(summarizedCount)) ? Number(summarizedCount) : 0,
    doc_id: docId ? String(docId) : "",
  };
}

const toClientSession = (session) => ({
  _id: session._id,
  title: session.title,
  lastMessage: session.lastMessage || "",
  updatedAt: session.updatedAt,
  createdAt: session.createdAt,
});

const toClientMessage = (message) => ({
  _id: message._id,
  role: message.role,
  content: message.content,
  text: message.content,
  createdAt: message.createdAt,
  metadata: message.metadata || {},
  sources: (message.metadata?.sources || []).map((s) => ({
    documentId: s.documentId?._id || s.documentId || null,
    file: s.documentId?.originalName || "Tai lieu",
    page: s.pageNumber ?? null,
    pageNumber: s.pageNumber ?? null,
  })),
});

const appendMessage = async (session, role, content, metadata = {}) => {
  const saved = await ChatMessage.create({
    sessionId: session._id,
    role,
    content,
    metadata,
  });

  session.lastMessage = content;
  session.updatedAt = new Date();
  await session.save();

  return saved;
};

const mapSourcesToDocuments = (aiSources, docByNameMap) => {
  return aiSources
    .map((src) => {
      const fileName = String(src?.file || "").toLowerCase().trim();
      const page = Number.isFinite(src?.page) ? src.page : undefined;
      const doc = docByNameMap.get(fileName);
      return {
        documentId: doc?._id,
        pageNumber: page,
      };
    })
    .filter((s) => s.documentId || s.pageNumber);
};

const enrichSources = (aiSources, docByNameMap) => {
  return aiSources.map((src) => {
    const fileName = String(src?.file || "").toLowerCase().trim();
    const doc = docByNameMap.get(fileName);
    return {
      ...src,
      file: doc && doc.originalName ? doc.originalName : src.file
    };
  });
};

const buildDocByNameMap = (docsArray) => {
  const docByName = new Map();
  for (const d of docsArray) {
    if (d.originalName) docByName.set(String(d.originalName).toLowerCase().trim(), d);
    if (d.storedName)   docByName.set(String(d.storedName).toLowerCase().trim(), d);
  }
  return docByName;
};

module.exports = {
  DEFAULT_ASSISTANT_TEXT,
  loadRecentHistory,
  buildPythonChatPayload,
  toClientSession,
  toClientMessage,
  appendMessage,
  mapSourcesToDocuments,
  enrichSources,
  buildDocByNameMap,
};
