"""Document Router - /upload, /ingest, /documents, /delete-vectors endpoints."""

import os
import shutil
from fastapi import APIRouter, HTTPException, UploadFile, File, Form, BackgroundTasks

from models.schemas import IngestRequest, DeleteVectorsRequest
from core.database import get_chroma_client
from core.config import UPLOAD_DIR
from ingest import ingest_document
from services.document_service import process_document_background

router = APIRouter(prefix="", tags=["documents"])


@router.post("/upload")
async def upload_file(
    file: UploadFile = File(...), collection_name: str = Form("course_materials")
):
    """Upload a file and ingest it into vector database."""
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    file_path = os.path.join(UPLOAD_DIR, file.filename)

    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    num_chunks = ingest_document(file.filename, collection_name)

    return {
        "message": "Upload thành công",
        "filename": file.filename,
        "chunks": num_chunks,
    }


@router.post("/ingest")
def trigger_ingest(req: IngestRequest, background_tasks: BackgroundTasks):
    """Trigger background ingestion task for a document."""
    background_tasks.add_task(process_document_background, req)
    return {"message": "Đang xử lý tài liệu"}


@router.get("/documents")
def list_documents(collection_name: str = "course_materials"):
    """List all documents (files) in a collection."""
    try:
        chroma_client = get_chroma_client()
        collection = chroma_client.get_collection(name=collection_name)
        result = collection.get(include=["metadatas"])

        sources = set()
        for meta in result["metadatas"]:
            if meta and "source" in meta:
                file_name = os.path.basename(meta["source"])
                sources.add(file_name)

        return {"collection": collection_name, "files": list(sources)}
    except Exception as e:
        return {"collection": collection_name, "files": [], "error": str(e)}


@router.delete("/documents/{file_name}")
def delete_document(file_name: str, collection_name: str = "course_materials"):
    """Delete a document from collection by file name."""
    try:
        chroma_client = get_chroma_client()
        collection = chroma_client.get_collection(name=collection_name)
        result = collection.get(include=["metadatas"])

        sources_to_delete = set()
        for meta in result["metadatas"]:
            if (
                meta
                and "source" in meta
                and os.path.basename(meta["source"]) == file_name
            ):
                sources_to_delete.add(meta["source"])

        if not sources_to_delete:
            raise HTTPException(
                status_code=404, detail=f"Không tìm thấy file {file_name}."
            )

        for source in sources_to_delete:
            collection.delete(where={"source": source})

        return {
            "message": f"Đã xóa thành công file {file_name} khỏi ChromaDB."
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/delete-vectors")
def delete_vectors(req: DeleteVectorsRequest):
    """
    Delete vectors from ChromaDB.

    Priority: doc_id > class_id > file_name
    """
    try:
        chroma_client = get_chroma_client()
        collection = chroma_client.get_collection(name=req.collection_name)
        deleted_count = 0

        if req.doc_id:
            result = collection.get(where={"doc_id": req.doc_id}, include=["metadatas"])
            ids_to_delete = result.get("ids", [])
            if ids_to_delete:
                collection.delete(ids=ids_to_delete)
                deleted_count = len(ids_to_delete)
                print(f"[delete-vectors] Xoa {deleted_count} chunk theo doc_id={req.doc_id}")
            else:
                if req.file_name:
                    all_data = collection.get(include=["metadatas"])
                    ids_by_name = [
                        all_data["ids"][i]
                        for i, meta in enumerate(all_data["metadatas"])
                        if (
                            meta
                            and os.path.basename(meta.get("source", ""))
                            == req.file_name
                        )
                    ]
                    if ids_by_name:
                        collection.delete(ids=ids_by_name)
                        deleted_count = len(ids_by_name)
                        print(
                            f"[delete-vectors] Fallback: Xoa {deleted_count} chunk theo file_name={req.file_name}"
                        )

        elif req.class_id:
            result = collection.get(where={"class_id": req.class_id}, include=["metadatas"])
            ids_to_delete = result.get("ids", [])
            if ids_to_delete:
                collection.delete(ids=ids_to_delete)
                deleted_count = len(ids_to_delete)
                print(f"[delete-vectors] Xoa {deleted_count} chunk theo class_id={req.class_id}")

        elif req.file_name:
            all_data = collection.get(include=["metadatas"])
            ids_by_name = [
                all_data["ids"][i]
                for i, meta in enumerate(all_data["metadatas"])
                if (
                    meta
                    and os.path.basename(meta.get("source", "")) == req.file_name
                )
            ]
            if ids_by_name:
                collection.delete(ids=ids_by_name)
                deleted_count = len(ids_by_name)
                print(f"[delete-vectors] Xoa {deleted_count} chunk theo file_name={req.file_name}")

        return {
            "message": f"Da xoa {deleted_count} chunk khoi ChromaDB.",
            "deleted": deleted_count,
        }
    except Exception as e:
        print(f"[delete-vectors] Loi: {e}")
        raise HTTPException(status_code=500, detail=str(e))
