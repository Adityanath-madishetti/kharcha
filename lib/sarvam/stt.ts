import "server-only";
import { sarvam } from "./client";

// Saaras (model "saaras:v4") turns a short voice clip into text.
// - language_code "unknown": Saaras detects the language itself, so a note
//   can be spoken in any of its 22 Indian languages or English, code-mixed too.
// - mode "transcribe": keeps the speaker's own script and writes spoken
//   numbers as digits ("ఎనిమిది వేలు" → 8000), which the 105B note reader
//   and the confirm screen both need.
// - The REST endpoint takes at most 30 seconds of audio. The recorder stops
//   itself at 30 s, and the route refuses large files.

export const STT_MODEL = "saaras:v4";
export const MAX_SECONDS = 30;

export type Transcript = { text: string; language: string | null };

// Browsers label recordings with codec details ("audio/webm;codecs=opus",
// "audio/ogg;codecs=opus"). Saaras accepts only the bare type and answers 400
// "Invalid file type" otherwise, so send just the part before ";".
export function baseAudioType(type: string): string | undefined {
  const base = type.split(";")[0].trim().toLowerCase();
  return base || undefined;
}

export async function transcribe(audio: Blob, filename: string): Promise<Transcript> {
  const res = await sarvam().speechToText.transcribe(
    {
      // Re-wrap the bytes: the SDK takes the type from the Blob itself, not
      // from contentType, so the codec suffix has to go from the Blob too.
      file: { data: new Blob([audio], { type: baseAudioType(audio.type) ?? "" }), filename, contentType: baseAudioType(audio.type) },
      model: STT_MODEL,
      mode: "transcribe",
      language_code: "unknown",
    },
    { timeoutInSeconds: 30, maxRetries: 1 },
  );
  return {
    text: (res.transcript ?? "").replace(/\s+/g, " ").trim(),
    language: res.language_code ?? null,
  };
}
