import json
import os
import re
from typing import Any, Dict, List

import httpx


OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
MODEL = "openai/gpt-4o-mini"
APP_TITLE = "NyayaAI"
APP_REFERER = "http://localhost:5173"
MAX_DOCUMENT_CHARS = 30000


def _api_key() -> str:
    key = os.getenv("OPENROUTER_API_KEY", "").strip()
    if not key:
        raise ValueError("OPENROUTER_API_KEY is missing. Add it to backend/.env before analyzing documents.")
    return key


def _headers() -> Dict[str, str]:
    return {
        "Authorization": f"Bearer {_api_key()}",
        "Content-Type": "application/json",
        "HTTP-Referer": os.getenv("OPENROUTER_SITE_URL", APP_REFERER),
        "X-Title": os.getenv("OPENROUTER_APP_NAME", APP_TITLE),
    }


def _trim_document(text: str) -> str:
    if len(text) <= MAX_DOCUMENT_CHARS:
        return text
    return text[:MAX_DOCUMENT_CHARS] + "\n\n[Document truncated for MVP analysis due to length.]"


def _extract_json(content: str) -> Dict[str, Any]:
    cleaned = content.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?", "", cleaned, flags=re.IGNORECASE).strip()
        cleaned = re.sub(r"```$", "", cleaned).strip()

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        if not match:
            raise ValueError("AI response was not valid JSON.")
        return json.loads(match.group(0))


def _normalize_analysis(data: Dict[str, Any]) -> Dict[str, Any]:
    defaults = {
        "executive_summary": "No summary was generated.",
        "important_clauses": [],
        "risky_clauses": [],
        "citizen_rights": [],
        "responsibilities": [],
        "important_dates": [],
        "simplified_explanation": "No simplified explanation was generated.",
        "translations": {"english": "", "hindi": "", "bengali": ""},
        "disclaimer": "This is AI-generated legal information, not legal advice. Please consult a qualified lawyer for important decisions.",
    }
    normalized = {**defaults, **data}
    translations = {**defaults["translations"], **(normalized.get("translations") or {})}
    if not translations["english"]:
        translations["english"] = normalized.get("simplified_explanation", "")
    normalized["translations"] = translations

    for key in ["important_clauses", "risky_clauses", "citizen_rights", "responsibilities", "important_dates"]:
        value = normalized.get(key)
        normalized[key] = value if isinstance(value, list) else []

    return normalized


async def _chat_completion(messages: List[Dict[str, str]], *, temperature: float = 0.2, response_format: Dict[str, str] | None = None) -> str:
    payload: Dict[str, Any] = {
        "model": MODEL,
        "messages": messages,
        "temperature": temperature,
    }
    if response_format:
        payload["response_format"] = response_format

    async with httpx.AsyncClient(timeout=90) as client:
        response = await client.post(OPENROUTER_URL, headers=_headers(), json=payload)
        response.raise_for_status()
        body = response.json()
        return body["choices"][0]["message"]["content"]


async def analyze_legal_document(document_text: str) -> Dict[str, Any]:
    system_prompt = (
        "You are NyayaAI, a plain-language Indian legal document assistant for ordinary citizens. "
        "Explain legal documents clearly for non-lawyers. Avoid legal jargon whenever possible. "
        "When uncertain or when text is incomplete, say so. This is informational assistance, not legal advice."
    )
    user_prompt = f"""
Analyze this legal document and return ONLY valid JSON. Do not include markdown.

Required JSON shape:
{{
  "executive_summary": "short simple summary",
  "important_clauses": [
    {{"title": "clause name", "explanation": "simple explanation", "source_hint": "short quote or location if visible"}}
  ],
  "risky_clauses": [
    {{"title": "risk name", "risk_level": "Low|Medium|High", "explanation": "what to be careful about"}}
  ],
  "citizen_rights": ["right in simple language"],
  "responsibilities": ["responsibility in simple language"],
  "important_dates": [
    {{"date": "date or deadline", "meaning": "why it matters"}}
  ],
  "simplified_explanation": "plain-language explanation for a non-lawyer",
  "translations": {{
    "english": "same simplified explanation in English",
    "hindi": "Hindi translation in Devanagari",
    "bengali": "Bengali translation in Bangla script"
  }},
  "disclaimer": "This is AI-generated legal information, not legal advice. Please consult a qualified lawyer for important decisions."
}}

Document text:
\"\"\"{_trim_document(document_text)}\"\"\"
"""
    content = await _chat_completion(
        [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        response_format={"type": "json_object"},
    )
    return _normalize_analysis(_extract_json(content))


async def answer_document_question(
    *,
    document_text: str,
    analysis: Dict[str, Any],
    user_message: str,
    history: List[Dict[str, str]],
) -> str:
    safe_history = [
        {"role": item["role"], "content": item["content"]}
        for item in history[-8:]
        if item.get("role") in {"user", "assistant"} and item.get("content")
    ]
    messages = [
        {
            "role": "system",
            "content": (
                "You are NyayaAI, a helpful legal awareness assistant. Answer in simple language. "
                "Prefer the uploaded document as your source. If the user asks general legal awareness, "
                "answer generally and remind them to consult a qualified lawyer for serious decisions."
            ),
        },
        {
            "role": "user",
            "content": (
                "Uploaded document analysis:\n"
                f"{json.dumps(analysis, ensure_ascii=False)}\n\n"
                "Uploaded document text:\n"
                f"\"\"\"{_trim_document(document_text)}\"\"\""
            ),
        },
        *safe_history,
        {"role": "user", "content": user_message},
    ]
    return await _chat_completion(messages, temperature=0.35)


async def explain_like_15(*, document_text: str, analysis: Dict[str, Any]) -> str:
    prompt = f"""
Explain this uploaded legal document like the reader is 15 years old.
Use very short paragraphs, simple everyday words, and concrete examples.
Avoid legal jargon. Include the biggest risks and what the person should be careful about.
End with: "This is not legal advice. Ask a trusted lawyer before making serious decisions."

Existing analysis:
{json.dumps(analysis, ensure_ascii=False)}

Document text:
\"\"\"{_trim_document(document_text)}\"\"\"
"""
    return await _chat_completion(
        [
            {
                "role": "system",
                "content": "You explain legal documents in extremely simple language for teenagers.",
            },
            {"role": "user", "content": prompt},
        ],
        temperature=0.25,
    )
