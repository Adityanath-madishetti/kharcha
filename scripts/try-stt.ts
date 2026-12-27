// npm run try:stt [-- path/to/clip]
// With a file: transcribes it with Saaras. Without: speaks three notes with
// Bulbul (Telugu, Hindi, English), then transcribes each, so both voice
// models are checked in one run.
import { readFileSync } from "node:fs";
import { sarvam } from "../lib/sarvam/client";
import { transcribe } from "../lib/sarvam/stt";

const NOTES = [
  { lang: "te-IN", speaker: "kavitha_te_conversation", text: "ఇంటి అద్దె ఎనిమిది వేలు, ప్రతి నెల ఐదవ తేదీన కట్టాలి" },
  { lang: "hi-IN", speaker: "aparna_hi_customer", text: "मार्च तक गोवा ट्रिप के लिए बीस हज़ार रुपये बचाने हैं" },
  { lang: "en-IN", speaker: "aditya_hi_conversational", text: "Keep eating out under two thousand rupees this month" },
];

async function main() {
  const file = process.argv[2];
  if (file) {
    const blob = new Blob([readFileSync(file)]);
    console.log(await transcribe(blob, file.split("/").pop()!));
    return;
  }
  for (const n of NOTES) {
    const t0 = Date.now();
    const tts = await sarvam().textToSpeech.convert({
      text: n.text,
      target_language_code: n.lang as "te-IN",
      speaker: n.speaker as never,
      model: "bulbul:v4-flash",
    });
    const wav = Buffer.from(tts.audios[0], "base64");
    const t1 = Date.now();
    const out = await transcribe(new Blob([wav], { type: "audio/wav" }), "note.wav");
    console.log(`${n.lang}  said: ${n.text}\n        heard: ${out.text}  [${out.language}]  tts ${t1 - t0}ms, stt ${Date.now() - t1}ms\n`);
  }
}
main().catch((e) => { console.error(e?.message ?? e); process.exit(1); });
