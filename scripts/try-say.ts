// npm run try:say [-- path/to/clip]
// Checks "Say it" end to end against the live APIs. With a file: sends that
// clip to Sarvam Dictate and prints the draft bill. Without: Bulbul speaks a
// set of everyday expenses (Telugu, Hindi, English, code-mixed, a past day, a
// said total, no price at all), and each goes through Dictate + lib/spoken.ts.
import { readFileSync } from "node:fs";
import { sarvam } from "../lib/sarvam/client";
import { dictateExpense } from "../lib/sarvam/dictate";
import { spokenDraft } from "../lib/spoken";
import { todayIST } from "../lib/dates";

const CLIPS = [
  { lang: "te-IN", speaker: "kavitha_te_conversation", text: "రైతు బజార్‌లో టమాటాలు రెండు కిలోలు ఎనభై రూపాయలు, ఉల్లిపాయలు ఒక కిలో నలభై, కొత్తిమీర పది రూపాయలు" },
  { lang: "te-IN", speaker: "srinath_te_customer", text: "నిన్న ఆటోకి అరవై రూపాయలు ఇచ్చాను" },
  { lang: "hi-IN", speaker: "aparna_hi_customer", text: "कल डी मार्ट से सामान लिया, कुल बारह सौ पचास रुपये हुए" },
  { lang: "hi-IN", speaker: "shubh_hi_customer", text: "पेट्रोल पंप पर पाँच सौ का पेट्रोल डलवाया" },
  { lang: "en-IN", speaker: "aditya_hi_conversational", text: "Swiggy order, chicken biryani three hundred and twenty rupees" },
  { lang: "te-IN", speaker: "sravani_te_companion", text: "Ratnadeep లో milk packet ముప్పై, bread నలభై, total డెబ్బై" },
  { lang: "en-IN", speaker: "aditya_hi_conversational", text: "Bought some medicines at Apollo pharmacy" },
  // Longer clips are where Telugu prices stayed as words before the digits rule.
  { lang: "te-IN", speaker: "kavitha_te_conversation", text: "ఈరోజు రైతు బజార్‌లో టమాటాలు రెండు కిలోలు ఎనభై రూపాయలు, ఉల్లిపాయలు ఒక కిలో నలభై, కొత్తిమీర పది రూపాయలు, బెండకాయలు అర కిలో ముప్పై ఐదు, పచ్చిమిర్చి పదిహేను రూపాయలు, కరివేపాకు ఐదు రూపాయలు తీసుకున్నాను" },
  { lang: "ta-IN", speaker: "kavitha_te_conversation", text: "நேற்று ஆட்டோவுக்கு எழுபது ரூபாய் கொடுத்தேன்" },
];

async function run(blob: Blob, name: string, said?: string) {
  const t0 = Date.now();
  const d = await dictateExpense(blob, name, ["Ratnadeep", "D-Mart", "Rythu Bazar"]);
  const r = spokenDraft(d.output, d.heard, todayIST());
  console.log(`said:   ${said ?? "(file)"}\nheard:  ${d.heard}  [${d.language}]  ${Date.now() - t0}ms`);
  console.log(`record: ${d.output ?? "(none)"}`);
  console.log(`draft:  ${r ? JSON.stringify(r.draft) : "null"}${r?.dropped ? `  dropped ${r.dropped}` : ""}\n`);
}

async function main() {
  const file = process.argv[2];
  if (file) return run(new Blob([readFileSync(file)], { type: file.endsWith(".wav") ? "audio/wav" : "" }), file.split("/").pop()!);
  for (const c of CLIPS) {
    const tts = await sarvam().textToSpeech.convert({ text: c.text, language_code: c.lang as "te-IN", speaker: c.speaker as never, model: "bulbul:v4-flash" });
    await run(new Blob([Buffer.from(tts.audios[0], "base64")], { type: "audio/wav" }), "clip.wav", c.text);
  }
}
main().catch((e) => { console.error(e?.message ?? e); process.exit(1); });
