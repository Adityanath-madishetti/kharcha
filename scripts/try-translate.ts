// Quick live check of "Show in English": npm run try:translate
import { toEnglish } from "@/lib/sarvam/translate";

const names = ["బియ్యం", "కందిపప్పు", "నూనె", "చక్కెర", "ఉల్లిపాయలు", "టమాటా", "कूरगायलु", "आटा", "Rice", "SRI LAKSHMI SUPERMARKET", "వెంకటేశ్వర కిరాణా"];
async function main() {
  const t = Date.now();
  const english = await toEnglish(names);
  names.forEach((n, i) => console.log(`${n.padEnd(24)} → ${english[i]}`));
  console.log(`${Date.now() - t} ms`);
}

main();
