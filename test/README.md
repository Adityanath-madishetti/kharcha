# Sarvam Bench

A small, standalone playground for testing three Sarvam AI APIs. Everything lives
in `test/` and touches nothing in the parent project.

## Run

```bash
cd test
.venv/bin/python -m uvicorn app:app --port 8420
# open http://127.0.0.1:8420
```

If the venv is missing:

```bash
uv venv && uv pip install "sarvamai>=0.1.53" fastapi "uvicorn[standard]" python-multipart python-dotenv pillow
```

## The three benches

| # | Feature | Model / endpoint | Notes |
|---|---------|------------------|-------|
| 1 | Receipt extraction | `doc_ai.extract` (Sarvam Vision) | Schema-typed fields + per-field confidence dots. `basic` ₹1/page, `advanced` ₹2.50/page. |
| 2 | Prompt → response | `sarvam-105b` | Reasoning **off** by default; falls back to `reasoning_content` if `content` is null. |
| 3 | Text → speech | `bulbul:v4-flash` | Telugu + Hindi, 5 verified voices each, pace control. WAVs saved to `outputs/`. |

## The API key

Lives in `test/.env` (chmod 600, gitignored). It is read once at startup and is
stripped from any error text before that text reaches the browser.

## Things worth knowing

These cost real credits, so the UI makes each call deliberate: one button, one
call, with elapsed time and a session call counter in the footer. No polling
loops, no calls on page load, no retries.

- Speaker IDs are the full `name_language_style` form. v3 short names like
  `shubh` return 400 on v4-flash. The 5 Telugu and 5 Hindi IDs in `app.py` were
  read from the live API roster (263 personas) on 2026-12-24, not from memory.
- `doc_ai.extract` wants `schema` as a JSON **string**, `file` as a **list** of
  `(name, fileobj, mime)` tuples, and results from `get_results` (Parse would
  use `get_download_url` instead).
- Write TTS input in native script. Romanised Indic text degrades the voice.

## Sample

`samples/receipt.png` is a generated Hyderabad supermarket bill with a known
total of ₹1,848.00, so extraction accuracy can be checked rather than assumed.
