const $ = (id) => document.getElementById(id);
let calls = 0;
const bumpCalls = () => { calls++; $("callCount").textContent = `${calls} API call${calls===1?"":"s"} this session`; };

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => (
  {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = (n) => (typeof n === "number" ? "₹" + n.toLocaleString("en-IN", {minimumFractionDigits:2, maximumFractionDigits:2}) : "—");

function busy(btn, screen, label) {
  btn.disabled = true; btn.classList.add("busy");
  btn.dataset.orig = btn.dataset.orig || btn.textContent;
  btn.textContent = "Working…";
  screen.innerHTML = `<p class="idle"><span class="spin">◴</span> ${esc(label)}</p>`;
}
function done(btn) {
  btn.disabled = false; btn.classList.remove("busy");
  btn.textContent = btn.dataset.orig;
}
function showErr(screen, msg) { screen.innerHTML = `<p class="err">${esc(msg)}</p>`; }

/* ---------------- 1. Document AI ---------------- */
const drop = $("drop"), fileInput = $("file"), docGo = $("docGo");
let picked = null;

function setFile(f) {
  if (!f) return;
  picked = f;
  $("dropText").textContent = f.name;
  drop.classList.add("loaded");
  docGo.disabled = false;
  $("docCost").textContent = `Ready — one extract job (${$("docMode").value}).`;
}
fileInput.addEventListener("change", e => setFile(e.target.files[0]));
["dragenter","dragover"].forEach(ev => drop.addEventListener(ev, e => {
  e.preventDefault(); drop.classList.add("hot");
}));
["dragleave","drop"].forEach(ev => drop.addEventListener(ev, e => {
  e.preventDefault(); drop.classList.remove("hot");
}));
drop.addEventListener("drop", e => setFile(e.dataTransfer.files[0]));

docGo.addEventListener("click", async () => {
  if (!picked) return;
  const screen = $("docOut");
  busy(docGo, screen, "Uploading and polling the extract job…");
  $("docTimer").textContent = "";
  const fd = new FormData();
  fd.append("file", picked);
  fd.append("mode", $("docMode").value);
  try {
    const r = await fetch("/api/receipt", {method:"POST", body:fd});
    const d = await r.json();
    bumpCalls();
    if (!d.ok) return showErr(screen, d.error);
    $("docTimer").textContent = `${d.elapsed}s`;
    renderReceipt(screen, d);
  } catch (err) { showErr(screen, err.message); }
  finally { done(docGo); }
});

function renderReceipt(screen, d) {
  const res = d.result || {};
  const fields = res.result || res;           // tolerate {result:{...}} nesting
  const ann = res.annotations || {};
  const items = Array.isArray(fields.line_items) ? fields.line_items : [];

  const dot = (k) => {
    const c = ann?.[k]?.confidence;
    if (typeof c !== "number") return "";
    const col = c > .8 ? "var(--green)" : c > .5 ? "var(--amber)" : "var(--red)";
    return `<i class="conf" style="background:${col}" title="confidence ${c.toFixed(2)}"></i>`;
  };

  screen.innerHTML = `
    <div class="kv">
      <span>job <b>${esc((d.job_id||"").slice(0,8))}</b></span>
      <span>status <b>${esc(d.status)}</b></span>
      <span>mode <b>${esc(d.mode)}</b></span>
      ${d.pages ? `<span>pages <b>${esc(d.pages)}</b></span>` : ""}
    </div>
    <p class="merchant">${esc(fields.merchant_name || "Unnamed merchant")}${dot("merchant_name")}</p>
    <div class="kv" style="border:0;padding:0;margin:.2rem 0 .8rem">
      <span>${esc(fields.receipt_date || "no date")}</span>
      ${fields.invoice_number ? `<span>#${esc(fields.invoice_number)}</span>` : ""}
    </div>
    ${items.length ? `<table class="items">
      <thead><tr><th>Item</th><th>Qty</th><th>Amount</th></tr></thead>
      <tbody>${items.map(it => `<tr>
        <td>${esc(it.description||"—")}</td>
        <td>${esc(it.quantity ?? "—")}</td>
        <td>${money(it.amount)}</td></tr>`).join("")}</tbody>
    </table>` : ""}
    <div class="totline"><span>Subtotal${dot("subtotal")}</span><span>${money(fields.subtotal)}</span></div>
    <div class="totline"><span>Tax${dot("tax_amount")}</span><span>${money(fields.tax_amount)}</span></div>
    <div class="totline grand"><span>Total${dot("total_amount")}</span><span>${money(fields.total_amount)}</span></div>
    <details style="margin-top:1rem"><summary style="cursor:pointer;color:var(--paper-dim);font-size:11px">Raw JSON</summary>
      <pre>${esc(JSON.stringify(res, null, 2))}</pre></details>`;
}

$("docMode").addEventListener("change", () => {
  if (picked) $("docCost").textContent = `Ready — one extract job (${$("docMode").value}).`;
});

/* ---------------- 2. Chat ---------------- */
$("chatChips").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  $("prompt").value = b.dataset.p; $("prompt").focus();
});

$("chatGo").addEventListener("click", async () => {
  const prompt = $("prompt").value.trim();
  const screen = $("chatOut");
  if (!prompt) return showErr(screen, "Type a prompt first.");
  busy($("chatGo"), screen, "Generating…");
  $("chatTimer").textContent = "";
  const fd = new FormData();
  fd.append("prompt", prompt);
  fd.append("reasoning", $("effort").value);
  try {
    const r = await fetch("/api/chat", {method:"POST", body:fd});
    const d = await r.json();
    bumpCalls();
    if (!d.ok) return showErr(screen, d.error);
    $("chatTimer").textContent = `${d.elapsed}s`;
    const u = d.usage || {};
    screen.innerHTML = `
      <div class="kv">
        <span>model <b>${esc(d.model)}</b></span>
        <span>finish <b>${esc(d.finish_reason||"—")}</b></span>
        ${u.prompt_tokens!=null?`<span>in <b>${u.prompt_tokens}</b></span>`:""}
        ${u.completion_tokens!=null?`<span>out <b>${u.completion_tokens}</b></span>`:""}
      </div>
      <p class="answer">${esc(d.content)}</p>`;
  } catch (err) { showErr(screen, err.message); }
  finally { done($("chatGo")); }
});

/* ---------------- 3. TTS ---------------- */
let SPEAKERS = {};
const langSel = $("lang"), spkSel = $("speaker");

function fillSpeakers() {
  const list = SPEAKERS[langSel.value] || [];
  spkSel.innerHTML = list.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join("");
}
fetch("/api/speakers").then(r => r.json()).then(d => {
  SPEAKERS = d.speakers || {}; fillSpeakers();
});
langSel.addEventListener("change", () => {
  fillSpeakers();
  $("ttsText").value = langSel.value === "hi-IN"
    ? "नमस्ते! आपका ऑर्डर सफलतापूर्वक दर्ज कर लिया गया है।"
    : "నమస్కారం! మీ ఆర్డర్ విజయవంతంగా నమోదు చేయబడింది.";
});
$("pace").addEventListener("input", e => $("paceVal").textContent = Number(e.target.value).toFixed(1));

$("ttsGo").addEventListener("click", async () => {
  const text = $("ttsText").value.trim();
  const screen = $("ttsOut");
  if (!text) return showErr(screen, "Type something to speak.");
  busy($("ttsGo"), screen, "Synthesising…");
  $("ttsTimer").textContent = "";
  const fd = new FormData();
  fd.append("text", text);
  fd.append("language_code", langSel.value);
  fd.append("speaker", spkSel.value);
  fd.append("pace", $("pace").value);
  try {
    const r = await fetch("/api/tts", {method:"POST", body:fd});
    const d = await r.json();
    bumpCalls();
    if (!d.ok) return showErr(screen, d.error);
    $("ttsTimer").textContent = `${d.elapsed}s`;
    screen.innerHTML = `
      <div class="kv">
        <span>voice <b>${esc(d.speaker)}</b></span>
        <span>lang <b>${esc(d.language_code)}</b></span>
        <span>size <b>${(d.bytes/1024).toFixed(1)} KB</b></span>
      </div>
      <audio controls autoplay src="data:audio/wav;base64,${d.audio}"></audio>
      <a class="dl" href="/api/outputs/${encodeURIComponent(d.filename)}" download>Download ${esc(d.filename)}</a>`;
  } catch (err) { showErr(screen, err.message); }
  finally { done($("ttsGo")); }
});
