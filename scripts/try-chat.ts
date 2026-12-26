// Live check of the knowledge parser (Sarvam 105B) on many phrasings:
//   npm run try:chat                 → the built-in set
//   npm run try:chat -- "rent 8k 5th" → one note
import { parseKnowledge } from "../lib/sarvam/chat";

const NOTES = [
  "rent is 8000 on the 5th",
  "ఇంటి అద్దె 8000, ప్రతి నెల 5న",
  "8000 rent 5th",
  "save 20k by march",
  "మార్చి లోపు గోవా ట్రిప్ కోసం 20 వేలు దాచాలి",
  "मुझे जून तक 50 हज़ार बचाने हैं बाइक के लिए",
  "keep groceries under 5000",
  "బయట తినడం 2000 దాటకూడదు నెలకి",
  "ఈ నెల పెళ్లి ఉంది",
  "salary comes on the 1st",
  "netflix 649 on 12th and gym 1500 on 1st",
  "sister wedding gift 5000 on jan 10",
  "EMI 12,500 every month",
  "hello how are you",
  "pay 3000",
  "बिजली का बिल लगभग 1200 आता है",
];

async function main() {
  const one = process.argv.slice(2).join(" ");
  for (const note of one ? [one] : NOTES) {
    const t0 = Date.now();
    try {
      const { cards } = await parseKnowledge(note, "2026-12-26");
      console.log(`\n${note}  (${Date.now() - t0} ms)`);
      for (const c of cards) console.log("  ", JSON.stringify(c));
      if (!cards.length) console.log("   (no cards)");
    } catch (e) {
      console.log(`\n${note}  FAILED: ${(e as Error).message}`);
    }
  }
}
main();
