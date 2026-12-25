"""Sarvam AI playground — a small bench for testing three Sarvam APIs.

Isolated test harness. Run:  .venv/bin/python -m uvicorn app:app --port 8420
"""
import base64
import io
import json
import os
import time
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, UploadFile
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from sarvamai import SarvamAI

load_dotenv()

BASE = Path(__file__).parent
OUTPUTS = BASE / "outputs"
OUTPUTS.mkdir(exist_ok=True)

API_KEY = os.environ.get("SARVAM_API_KEY")
if not API_KEY:
    raise RuntimeError("SARVAM_API_KEY missing. Add it to test/.env")

client = SarvamAI(api_subscription_key=API_KEY)

app = FastAPI(title="Sarvam Playground")

TERMINAL = {"completed", "partially_completed", "failed", "rejected"}

# Verified live from the API's 400-error roster on 2026-12-24 (263 personas).
SPEAKERS = {
    "te-IN": ["kavitha_te_conversation", "sravani_te_companion", "srinath_te_customer",
              "lavanya_te_narration", "venkat_te_narration"],
    "hi-IN": ["aparna_hi_customer", "shubh_hi_customer", "ishita_hi_ads",
              "ashok_hi_news", "aditya_hi_conversational"],
}


def _err(exc: Exception, status: int = 500):
    msg = str(exc)
    # Never leak the subscription key into a browser-visible payload.
    if API_KEY:
        msg = msg.replace(API_KEY, "***")
    return JSONResponse({"ok": False, "error": msg[:600]}, status_code=status)


@app.get("/api/speakers")
def speakers():
    return {"ok": True, "speakers": SPEAKERS}


# ---------------------------------------------------------------- 1. Document AI
@app.post("/api/receipt")
async def receipt(file: UploadFile = File(...), mode: str = Form("basic")):
    """Extract structured receipt fields with Sarvam Document AI (Sarvam Vision)."""
    t0 = time.time()
    schema = {
        "type": "object",
        "properties": {
            "merchant_name": {"type": "string", "description": "Shop or merchant name"},
            "receipt_date": {"type": "string", "description": "Date on the receipt, YYYY-MM-DD"},
            "invoice_number": {"type": "string", "description": "Bill or invoice number"},
            "line_items": {
                "type": "array",
                "description": "Items purchased",
                "items": {
                    "type": "object",
                    "properties": {
                        "description": {"type": "string", "description": "Item name"},
                        "quantity": {"type": "number", "description": "Quantity"},
                        "amount": {"type": "number", "description": "Line total in INR"},
                    },
                },
            },
            "subtotal": {"type": "number", "description": "Subtotal before tax, INR"},
            "tax_amount": {"type": "number", "description": "Total tax/GST, INR"},
            "total_amount": {"type": "number", "description": "Grand total payable, INR"},
        },
    }

    raw = await file.read()
    content_type = file.content_type or "application/octet-stream"

    try:
        job = client.doc_ai.extract(
            # `file` is always a list of (name, fileobj, mime) tuples.
            file=[(file.filename, io.BytesIO(raw), content_type)],
            schema=json.dumps(schema),   # JSON string, not a dict
            language="en-IN",
            mode=mode,
            output_format="json",
        )

        deadline = time.time() + 180
        status = None
        while time.time() < deadline:
            st = client.doc_ai.get_status(job_id=job.job_id)
            status = str(st.status).lower()
            if status in TERMINAL:
                break
            time.sleep(3)

        if status not in ("completed", "partially_completed"):
            return JSONResponse(
                {"ok": False, "error": f"Document job ended as '{status}'."}, status_code=502
            )

        # Extract jobs use get_results (Parse would use get_download_url).
        res = client.doc_ai.get_results(job_id=job.job_id)
        result = res.result
        if hasattr(result, "model_dump"):
            result = result.model_dump()

        pages = getattr(st, "pages_processed", None)
        return {
            "ok": True,
            "result": result,
            "job_id": job.job_id,
            "status": status,
            "pages": pages,
            "mode": mode,
            "elapsed": round(time.time() - t0, 2),
        }
    except Exception as exc:
        return _err(exc)


# ---------------------------------------------------------------- 2. Chat
@app.post("/api/chat")
async def chat(prompt: str = Form(...), reasoning: str = Form("off")):
    """Single-turn completion against sarvam-105b."""
    t0 = time.time()
    kwargs = {
        "model": "sarvam-105b",
        "messages": [{"role": "user", "content": prompt}],
    }
    # Reasoning is ON at "low" by default; None disables it and avoids
    # reasoning tokens eating the budget and returning content=None.
    kwargs["reasoning_effort"] = reasoning if reasoning in ("low", "medium", "high") else None

    try:
        resp = client.chat.completions(**kwargs)
        choice = resp.choices[0]
        content = choice.message.content
        reasoning_content = getattr(choice.message, "reasoning_content", None)
        finish = getattr(choice, "finish_reason", None)

        if not content and reasoning_content:
            content = f"[model returned only reasoning; finish_reason={finish}]\n\n{reasoning_content}"

        usage = getattr(resp, "usage", None)
        if hasattr(usage, "model_dump"):
            usage = usage.model_dump()

        return {
            "ok": True,
            "content": content or "",
            "finish_reason": finish,
            "usage": usage,
            "model": "sarvam-105b",
            "elapsed": round(time.time() - t0, 2),
        }
    except Exception as exc:
        return _err(exc)


# ---------------------------------------------------------------- 3. TTS
@app.post("/api/tts")
async def tts(text: str = Form(...), language_code: str = Form("hi-IN"),
              speaker: str = Form("aparna_hi_customer"), pace: float = Form(1.0)):
    """Synthesise speech with bulbul:v4-flash."""
    t0 = time.time()
    if len(text) > 2500:
        return JSONResponse(
            {"ok": False, "error": "REST limit is 2500 characters."}, status_code=400
        )
    try:
        resp = client.text_to_speech.convert(
            text=text,
            language_code=language_code,
            model="bulbul:v4-flash",
            speaker=speaker,
            pace=pace,
            enable_preprocessing=True,
        )
        # REST returns base64 audio in .audios[0]
        audios = resp.audios if hasattr(resp, "audios") else resp["audios"]
        audio_bytes = base64.b64decode(audios[0])

        name = f"tts_{language_code.replace('-', '')}_{int(time.time())}.wav"
        (OUTPUTS / name).write_bytes(audio_bytes)

        return {
            "ok": True,
            "audio": audios[0],          # browser plays it inline
            "filename": name,
            "bytes": len(audio_bytes),
            "speaker": speaker,
            "language_code": language_code,
            "elapsed": round(time.time() - t0, 2),
        }
    except Exception as exc:
        return _err(exc)


@app.get("/api/outputs/{name}")
def get_output(name: str):
    path = (OUTPUTS / name).resolve()
    if path.parent != OUTPUTS.resolve() or not path.exists():
        return JSONResponse({"ok": False, "error": "Not found"}, status_code=404)
    return FileResponse(path, media_type="audio/wav")


app.mount("/", StaticFiles(directory=BASE / "static", html=True), name="static")
