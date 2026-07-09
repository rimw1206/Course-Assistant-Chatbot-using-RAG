const PYTHON_FETCH_TIMEOUT_MS = Number(process.env.PYTHON_FETCH_TIMEOUT_MS) || 120000;

function pythonFetch(url, options = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), PYTHON_FETCH_TIMEOUT_MS);
  return fetch(url, { ...options, signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

const getPythonServiceUrl = () => {
  const url = process.env.PYTHON_SERVICE_URL;
  if (!url) throw new Error("Python service chưa được cấu hình.");
  return url;
};

// ── ENDPOINTS ──────────────────────────────────────────────────

const chatSync = async (payload) => {
  const pythonUrl = getPythonServiceUrl();
  const response = await pythonFetch(`${pythonUrl}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Python service error: ${response.status}`);
  }

  return response.json();
};

const triggerIngest = async (docObj) => {
  const pythonUrl = getPythonServiceUrl();
  return pythonFetch(`${pythonUrl}/ingest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(docObj),
  });
};

const deleteVectors = async (classId) => {
  const pythonUrl = process.env.PYTHON_SERVICE_URL;
  if (!pythonUrl) return; // Silent return
  
  return pythonFetch(`${pythonUrl}/delete-vectors`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ class_id: String(classId) }),
  });
};

const deleteDocumentVectors = async ({ docId, fileName, classId }) => {
  const pythonUrl = process.env.PYTHON_SERVICE_URL;
  if (!pythonUrl) return; // Silent return

  const res = await pythonFetch(`${pythonUrl}/delete-vectors`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      doc_id: String(docId),
      file_name: fileName,
      class_id: classId ? String(classId) : undefined,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Python delete-vectors failed (${res.status})`);
  }

  return res.json();
};

const generateQuiz = async (payload) => {
  const pythonUrl = getPythonServiceUrl();
  const res = await pythonFetch(`${pythonUrl}/generate-quiz`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Lỗi sinh câu hỏi từ AI.");
  }

  return res.json();
};

module.exports = {
  pythonFetch,
  getPythonServiceUrl,
  chatSync,
  triggerIngest,
  deleteVectors,
  deleteDocumentVectors,
  generateQuiz,
};
