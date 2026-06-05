import os
import shutil
import uuid
from pathlib import Path
from typing import Any, Dict, List

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from ai_service import analyze_legal_document, answer_document_question, explain_like_15
from pdf_extractor import PDFExtractionError, extract_text_from_pdf, validate_pdf_upload


load_dotenv()

BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

app = FastAPI(
    title="NyayaAI API",
    description="AI-powered plain-language legal document assistant.",
    version="1.0.0",
)


def allowed_frontend_origins() -> List[str]:
    local_origins = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
    production_origins = [
        origin.strip()
        for origin in os.getenv("FRONTEND_URL", "").split(",")
        if origin.strip()
    ]
    return list(dict.fromkeys([*local_origins, *production_origins]))


app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_frontend_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


DOCUMENT_STORE: Dict[str, Dict[str, Any]] = {}


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    document_id: str
    message: str
    history: List[ChatMessage] = []


class ExplainLike15Request(BaseModel):
    document_id: str


@app.get("/api/health")
def health() -> Dict[str, str]:
    return {"status": "ok", "service": "NyayaAI API"}


@app.post("/api/upload")
async def upload_document(file: UploadFile = File(...)) -> Dict[str, Any]:
    validate_pdf_upload(file)

    document_id = str(uuid.uuid4())
    safe_name = Path(file.filename or "legal-document.pdf").name
    saved_path = UPLOAD_DIR / f"{document_id}_{safe_name}"

    try:
        with saved_path.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        extracted_text = extract_text_from_pdf(saved_path)
        analysis = await analyze_legal_document(extracted_text)

        DOCUMENT_STORE[document_id] = {
            "filename": safe_name,
            "path": str(saved_path),
            "text": extracted_text,
            "analysis": analysis,
        }

        return {
            "document_id": document_id,
            "filename": safe_name,
            "character_count": len(extracted_text),
            "analysis": analysis,
        }
    except PDFExtractionError as exc:
        if saved_path.exists():
            saved_path.unlink()
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ValueError as exc:
        if saved_path.exists():
            saved_path.unlink()
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        if saved_path.exists():
            saved_path.unlink()
        raise HTTPException(
            status_code=500,
            detail="NyayaAI could not analyze this document right now. Please try again.",
        ) from exc
    finally:
        await file.close()


@app.post("/api/chat")
async def chat_with_document(payload: ChatRequest) -> Dict[str, str]:
    document = DOCUMENT_STORE.get(payload.document_id)
    if not document:
        raise HTTPException(status_code=404, detail="Document session not found. Please upload the PDF again.")

    if not payload.message.strip():
        raise HTTPException(status_code=400, detail="Please enter a question.")

    answer = await answer_document_question(
        document_text=document["text"],
        analysis=document["analysis"],
        user_message=payload.message,
        history=[message.model_dump() for message in payload.history],
    )
    return {"answer": answer}


@app.post("/api/explain-like-15")
async def simplify_for_teenager(payload: ExplainLike15Request) -> Dict[str, str]:
    document = DOCUMENT_STORE.get(payload.document_id)
    if not document:
        raise HTTPException(status_code=404, detail="Document session not found. Please upload the PDF again.")

    explanation = await explain_like_15(document_text=document["text"], analysis=document["analysis"])
    return {"explanation": explanation}
