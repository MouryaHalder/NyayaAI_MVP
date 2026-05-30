# NyayaAI

NyayaAI is a full-stack MVP that helps citizens understand legal PDFs in plain language and regional languages.

## Stack

- Frontend: React + Vite
- Backend: FastAPI
- AI: OpenRouter, `openai/gpt-4o-mini`
- PDF extraction: PyMuPDF

## Setup

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

Add your OpenRouter API key to `backend/.env`.

```bash
uvicorn main:app --reload
```

The API runs at `http://localhost:8000`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The app runs at `http://localhost:5173`.

## MVP Notes

- Uploaded document sessions are stored in backend memory for hackathon demos.
- Refresh/navigation is preserved on the frontend with `sessionStorage`.
- Text-based PDFs are supported. Scanned/image-only PDFs need OCR and are out of scope for this MVP.
- NyayaAI provides legal information, not legal advice.
