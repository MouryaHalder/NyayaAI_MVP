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

## Deployment

This project deploys as two services:

- Backend: Render Web Service from `backend/`
- Frontend: Vercel Vite app from `frontend/`

Never commit `backend/.env`. Add secrets only in the deployment dashboards.

### 1. Deploy Backend on Render

1. Push this repository to GitHub.
2. In Render, create a new Web Service from the GitHub repository.
3. Use these settings if you configure manually:
   - Root Directory: `backend`
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
4. Add environment variables:
   - `OPENROUTER_API_KEY`: your private OpenRouter key
   - `OPENROUTER_APP_NAME`: `NyayaAI`
   - `OPENROUTER_SITE_URL`: your final Vercel frontend URL
   - `FRONTEND_URL`: your final Vercel frontend URL
5. Copy the deployed Render backend URL. It will look like `https://nyayaai-backend.onrender.com`.

### 2. Deploy Frontend on Vercel

1. Import the same GitHub repository in Vercel.
2. Set the project root directory to `frontend`.
3. Vercel should use:
   - Install Command: `npm install`
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Add environment variable:
   - `VITE_API_BASE_URL`: `https://your-render-backend-url.onrender.com/api`
5. Deploy the frontend.

### 3. Final CORS Update

After Vercel gives you the public frontend URL, go back to Render and set:

```text
FRONTEND_URL=https://your-vercel-url.vercel.app
OPENROUTER_SITE_URL=https://your-vercel-url.vercel.app
```

Redeploy the Render backend after changing these variables.
