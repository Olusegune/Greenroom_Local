import { t as tr } from "./i18n";
import type { KeyStatus } from "./api";
import type { VoiceEntry } from "./types";

export type EngineChip = { level: "ready" | "partial" | "setup"; label: string; detail: string };

/** One line that answers "can I make speech right now, and where does it run?". */
export function engineChip(keys: KeyStatus, library: Pick<VoiceEntry, "provider">[], localReady: boolean): EngineChip {
  const cloud = keys.elevenlabs || keys.voicekiller || keys.kie || keys.inworld || !!keys.openai || !!keys.gemini;
  const localVoices = library.some((v) => ["piper", "chatterbox", "kokoro", "qwen", "wazobia", "local"].includes(v.provider));
  if (localReady && localVoices) return { level: "ready", label: cloud ? tr("Local + cloud") : tr("Offline ready"), detail: tr("Local voices are installed and in your library.") };
  if (localReady) return { level: "partial", label: cloud ? tr("Cloud + local engine") : tr("Engine ready"), detail: tr("A local engine is installed. Add voices in Voices, Casting call.") };
  if (cloud) return { level: "partial", label: tr("Cloud voices"), detail: tr("Cloud engines are connected. Install a local engine in Model Center to work offline.") };
  return { level: "setup", label: tr("Set up voices"), detail: tr("No voice engine is ready yet. Open Model Center to install one.") };
}
