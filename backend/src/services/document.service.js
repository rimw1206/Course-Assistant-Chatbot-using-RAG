const fs = require("fs");
const path = require("path");
const Document = require("../models/Document");
const { DOC_DIR } = require("../config/upload");
const pythonService = require("./python.service");

const triggerIngestion = async (documents) => {
  if (!process.env.PYTHON_SERVICE_URL) return;

  return Promise.all(
    documents.map((doc) =>
      pythonService.triggerIngest({
        docId: doc._id.toString(),
        classId: doc.classId.toString(),
        filePath: path.join(DOC_DIR, doc.storedName),
        mimeType: doc.mimetype,
        fileName: doc.originalName,
      }).catch((err) => console.error(`[ingest trigger] docId=${doc._id}`, err.message))
    )
  );
};

const deleteDocumentLogic = async (docId) => {
  const doc = await Document.findById(docId);
  if (!doc) return null;

  try {
    await pythonService.deleteDocumentVectors({
      docId: doc._id.toString(),
      fileName: doc.originalName,
      classId: doc.classId?.toString(),
    });
  } catch (err) {
    console.error(`[delete-vectors] docId=${doc._id}`, err.message);
  }

  const filePath = path.join(DOC_DIR, doc.storedName);
  fs.unlink(filePath, () => {});

  await Document.findByIdAndDelete(docId);
  return doc;
};

module.exports = {
  triggerIngestion,
  deleteDocumentLogic,
};
