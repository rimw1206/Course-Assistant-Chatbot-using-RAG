"""Chat Router - /chat and /chat-stream endpoints."""

import asyncio
import json
import re
import time
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from models.schemas import ChatRequest
from services.rag_service import (
    build_context,
    build_prompt,
    extract_cited_sources,
    extract_text,
    log_stage_timing,
    log_prompt_metrics,
    retrieve_documents,
)
from core.database import get_vector_db, get_chroma_client
from core.llm import get_llm
from hybrid_retriever import hybrid_retrieve_parallel
import memory_helper as mem

router = APIRouter(prefix="", tags=["chat"])


@router.post("/chat")
async def chat(request: ChatRequest):
    """
    Non-streaming chat endpoint.

    Retrieves documents, builds context, invokes LLM, and returns response with sources.
    """
    try:
        trace_id = f"chat-{int(time.time() * 1000)}"
        request_start = time.perf_counter()

        retrieval_start = time.perf_counter()
        vector_db = get_vector_db(request.collection_name)

        docs = await hybrid_retrieve_parallel(
            vector_db=vector_db,
            chroma_client=get_chroma_client(),
            collection_name=request.collection_name,
            query=request.message,
            k=4,
            class_id=request.class_id,
            mmr_lambda=0.5,  # TODO: use config
            doc_id=request.doc_id or None,
        )
        log_stage_timing("retrieval", retrieval_start, trace_id)

        if not docs:
            log_stage_timing("total", request_start, trace_id)
            return {"response": "Không có trong tài liệu", "sources": []}

        context_start = time.perf_counter()
        context, sources = build_context(docs)
        log_stage_timing("build_context", context_start, trace_id)

        prompt_start = time.perf_counter()
        prompt = build_prompt(context, request.message, request.history)
        log_stage_timing("build_prompt", prompt_start, trace_id)
        log_prompt_metrics(
            trace_id,
            context=context,
            prompt=prompt,
            history=request.history,
            docs=docs,
        )

        model_start = time.perf_counter()
        llm = get_llm(request.model_name)
        result = llm.invoke(prompt)
        log_stage_timing(f"model_invoke[{request.model_name}]", model_start, trace_id)

        cited_sources = extract_cited_sources(extract_text(result.content), sources)
        log_stage_timing("total", request_start, trace_id)

        return {"response": extract_text(result.content), "sources": cited_sources}

    except Exception as e:
        print("Chat Error:", str(e))
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/chat-stream")
async def chat_stream(request: ChatRequest):
    """
    Streaming chat endpoint.

    Streams tokens while building response, retrieves documents in parallel with memory,
    and sends sources after stream completes.
    """
    try:
        trace_id = f"stream-{int(time.time() * 1000)}"
        request_start = time.perf_counter()

        retrieval_start = time.perf_counter()
        vector_db = get_vector_db(request.collection_name)

        history_dicts = [{"role": m.role, "content": m.content} for m in request.history]

        retrieval_task = asyncio.create_task(
            hybrid_retrieve_parallel(
                vector_db=vector_db,
                chroma_client=get_chroma_client(),
                collection_name=request.collection_name,
                query=request.message,
                k=4,
                class_id=request.class_id,
                mmr_lambda=0.5,  # TODO: use config
                doc_id=request.doc_id or None,
            )
        )

        memory_task = None
        if request.class_id:
            memory_task = asyncio.create_task(
                asyncio.to_thread(
                    mem.build_memory_context,
                    query=request.message,
                    class_id=request.class_id,
                    summary=request.summary,
                    history=history_dicts,
                )
            )

        if memory_task:
            docs, memory_ctx = await asyncio.gather(retrieval_task, memory_task)
        else:
            docs = await retrieval_task
            memory_ctx = None

        log_stage_timing("retrieval+memory_parallel", retrieval_start, trace_id)

        if not docs:
            log_stage_timing("total", request_start, trace_id)

            async def no_docs_generator():
                yield f"data: {json.dumps({'type': 'sources', 'sources': []})}\n\n"
                yield f"data: {json.dumps({'type': 'token', 'content': 'Không có trong tài liệu'})}\n\n"
                yield "data: [DONE]\n\n"

            return StreamingResponse(no_docs_generator(), media_type="text/event-stream")

        context_start = time.perf_counter()
        context, sources = build_context(docs)
        log_stage_timing("build_context", context_start, trace_id)

        log_stage_timing("build_memory_context", retrieval_start, trace_id)

        prompt_start = time.perf_counter()
        prompt = build_prompt(context, request.message, request.history, memory_ctx)
        log_stage_timing("build_prompt", prompt_start, trace_id)
        log_prompt_metrics(
            trace_id,
            context=context,
            prompt=prompt,
            history=request.history,
            docs=docs,
            memory_ctx=memory_ctx,
        )

        async def token_generator():
            try:
                yield f"data: {json.dumps({'type': 'sources', 'sources': []})}\n\n"
                full_text = ""

                model_start = time.perf_counter()
                llm = get_llm(request.model_name, streaming=True)
                async for chunk in llm.astream(prompt):
                    chunk_text = extract_text(chunk.content)
                    if chunk_text:
                        full_text += chunk_text
                        if len(chunk_text) <= 30:
                            yield f"data: {json.dumps({'type': 'token', 'content': chunk_text})}\n\n"
                        else:
                            parts = re.split(r"(?<=[.!?\n])\s+", chunk_text)
                            for part in parts:
                                if part.strip():
                                    yield f"data: {json.dumps({'type': 'token', 'content': part + ' '})}\n\n"
                log_stage_timing(
                    f"model_stream[{request.model_name}]", model_start, trace_id
                )

                # Filter sources that were actually cited
                final_sources = extract_cited_sources(full_text, sources)
                yield f"data: {json.dumps({'type': 'sources', 'sources': final_sources})}\n\n"

                yield "data: [DONE]\n\n"
                log_stage_timing("stream_emit_done", request_start, trace_id)

                # Store message in vector DB after streaming
                if request.session_id and request.class_id:
                    await asyncio.to_thread(
                        mem.store_message_vector,
                        request.session_id,
                        request.class_id,
                        request.user_id,
                        "user",
                        request.message,
                    )

                # Auto-trigger compression if needed
                if (
                    request.session_id
                    and request.class_id
                    and mem.should_compress(history_dicts, request.summarized_count)
                ):
                    mem.run_compression_async(
                        session_id=request.session_id,
                        class_id=request.class_id,
                        user_id=request.user_id,
                        history=history_dicts,
                        current_summary=request.summary,
                        summarized_count=request.summarized_count,
                    )

                log_stage_timing("total", request_start, trace_id)

            except Exception as stream_err:
                print("Stream LLM Error:", str(stream_err))
                yield f"data: {json.dumps({'type': 'error', 'content': 'Lỗi trong quá trình tạo câu trả lời.'})}\n\n"
                yield "data: [DONE]\n\n"

        return StreamingResponse(token_generator(), media_type="text/event-stream")

    except Exception as e:
        print("Chat Stream Error:", str(e))
        raise HTTPException(status_code=500, detail=str(e))
