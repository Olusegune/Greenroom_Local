import { api, toUrl } from "./api";
import { engineLanguage, sampleLine } from "./lang";
import { useApp } from "./ctx";
import { stripTags } from "./direct";
import { ENGINES, providerFor } from "./engines";
import type { VoiceEntry } from "./types";

/** Hear a voice. A provider-hosted preview and any offline engine are free; anything else asks first, because it uses credits. */
export function useSample() {
  const { confirmSpend, toast, engines, priceLines, addLedger } = useApp();
  return async (v: VoiceEntry, line?: string): Promise<string> => {
    const text = line ?? sampleLine(v.language);
    try {
      if (v.previewUrl && line === undefined) return toUrl(await api.previewFetch(v.previewUrl));
      const e = ENGINES[v.provider];
      if (!e.local) {
        const price = priceLines([{ kind: "speech", engine: v.provider, chars: text.length }]);
        const ok = await confirmSpend({ title: "Hear this voice?", lines: [`${text.length} characters, spoken by ${v.name}`, ...price.lines], warn: price.warn, skipKey: "sample" });
        if (!ok) throw new Error("cancelled");
      }
      // Inworld previews use the streaming endpoint, which starts sooner and returns MP3.
      if (v.provider === "inworld") {
        const heard = await api.inworldPreview(stripTags(text), v.id, engines.inworldModel ?? "inworld-tts-2");
        addLedger({ kind: "sample", engine: e.label, chars: text.length, items: [{ kind: "speech", engine: v.provider, chars: text.length }] });
        return toUrl(heard);
      }
      const out = await api.runClip({ provider: providerFor(v.provider, engines.elevenModel, v.vkClone), text: e.tags ? text : stripTags(text), voice: v.id, language: engineLanguage(v.provider, v.language, text) });
      if (!e.local) addLedger({ kind: "sample", engine: e.label, chars: text.length, items: [{ kind: "speech", engine: v.provider, chars: text.length }] });
      return toUrl(out);
    } catch (err) {
      if ((err as Error).message !== "cancelled") toast((err as Error).message, true);
      throw err;
    }
  };
}

export function voiceLine(v: Pick<VoiceEntry, "language" | "accent" | "gender">): string {
  return [v.language, v.accent, v.gender].filter((x) => x && x !== "Not stated").join(" · ");
}
