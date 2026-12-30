import { t as tr } from "../i18n";
import { t } from "../i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, toUrl } from "../api";
import { useApp } from "../ctx";
import { KIE_DEFAULT_VOICE, KIE_VOICES } from "../engines";
import { buildReport, CLIPS, DIRECTION_CHECK_IDS, countByProvider, PROVIDER_INFO, type Result } from "../lab";
import type { VoiceInfo } from "../types";

export default function Lab() {
  const { keys, go, confirmSpend } = useApp();
  const available = useMemo(() => CLIPS.filter((c) => keys[PROVIDER_INFO[c.provider].key]), [keys]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [results, setResults] = useState<Record<string, Result>>({});
  const [voices, setVoices] = useState<VoiceInfo[]>([]);
  const [voice, setVoice] = useState("");
  const [voiceErr, setVoiceErr] = useState("");
  const [running, setRunning] = useState(false);
  const [saved, setSaved] = useState("");
  const stop = useRef(false);

  // A short, varied first pass avoids accidentally firing every cloud benchmark.
  useEffect(() => setPicked(new Set(available.slice(0, 6).map((c) => c.id))), [available]);
  useEffect(() => {
    if (!keys.elevenlabs) return;
    api
      .voicesMine()
      .then((v) => {
        setVoices(v);
        setVoice((cur) => cur || v[0]?.id || "");
        setVoiceErr("");
      })
      .catch((e: Error) => setVoiceErr(e.message));
  }, [keys.elevenlabs]);

  const chosen = available.filter((c) => picked.has(c.id));
  const patch = (id: string, r: Partial<Result>) => setResults((all) => ({ ...all, [id]: { state: "idle", ...all[id], ...r } }));

  const run = async () => {
    const ok = await confirmSpend({ title: t("Run {n} comparison clips?", { n: chosen.length }), lines: ["This is a comparison run. Each selected cloud clip sends only its displayed line to its provider.", ...countByProvider(chosen).map((s) => `${PROVIDER_INFO[s.provider].label}: ${s.n} clips, ${s.chars} characters`)] });
    if (!ok) return;
    setRunning(true);
    stop.current = false;
    for (const c of chosen) {
      if (stop.current) break;
      patch(c.id, { state: "running", error: undefined });
      try {
        // Kie only accepts the voices in its own list: the lab's ElevenLabs voice is used when Kie has it, otherwise George.
        const clipVoice = c.provider === "kie-tts" || c.provider === "kie-dialogue" ? (KIE_VOICES.some((k) => k.id === voice) ? voice : KIE_DEFAULT_VOICE) : voice;
        const out = await api.runClip({ provider: c.provider, text: c.text, voice: clipVoice });
        patch(c.id, { state: "done", url: toUrl(out), ms: out.ms });
      } catch (e) {
        patch(c.id, { state: "error", error: (e as Error).message });
      }
    }
    setRunning(false);
  };

  if (!keys.elevenlabs && !keys.kie) {
    return (
      <section>
        <h1>{t("Voice lab")}</h1>
        <div className="empty">
          <h2>{t("Add a key to begin")}</h2>
          <p className="muted">{t("The lab asks each provider for the same short lines so you can hear which sounds most alive.")}</p>
          <button className="primary" onClick={() => go("settings")}>
            {t("Open Settings")}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section>
      <div>
        <h1>{t("Voice lab")}</h1>
        <p className="lede">{t("The same lines from each provider and model. Play them, rate 1 to 5, then save the report. Nothing runs until you confirm. To compare accents, use Accent test under Voices.")}</p>
      </div>
      {keys.elevenlabs && (
        <div className="row">
          <label htmlFor="lab-voice" className="muted small">
            {t("ElevenLabs voice")}
          </label>
          <select id="lab-voice" value={voice} onChange={(e) => setVoice(e.target.value)} disabled={voices.length === 0}>
            {voices.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          {voiceErr && <span className="err-text small">{voiceErr}</span>}
        </div>
      )}
      <div className="lab-preset card">
        <div><strong>{t("Comparison set")}</strong><p className="muted small">{t("Start with six representative clips, then add only the expressions or providers you want to judge.")}</p></div>
        <div className="row wrap"><button onClick={() => setPicked(new Set(available.slice(0, 6).map((c) => c.id)))} disabled={running}>{t("Recommended 6")}</button><button onClick={() => setPicked(new Set(DIRECTION_CHECK_IDS.filter((id) => available.some((c) => c.id === id))))} disabled={running} title={t("One line, five written directions, on ElevenLabs v4 and v3 with the voice chosen above")}>{t("Written direction check")}</button><button className="sm" onClick={() => setPicked(new Set())} disabled={running}>{t("Clear selection")}</button><span className="muted small">{t("{n} selected", { n: chosen.length })}</span></div>
      </div>
      {(["Speech with feeling", "Written direction", "Body sounds"] as const).map((g) => (
        <details key={g} className="card fold" open>
          <summary>
            <strong>{tr(g)}</strong> <span className="muted small">{CLIPS.filter((c) => c.group === g).length}{" "}{t("clips")}</span>
          </summary>
          {CLIPS.filter((c) => c.group === g).map((c) => {
            const usable = keys[PROVIDER_INFO[c.provider].key];
            const r = results[c.id];
            return (
              <div key={c.id} style={{ borderTop: "1px solid var(--line)", padding: "12px 0", opacity: usable ? 1 : 0.5 }}>
                <label className="row">
                  <input type="checkbox" disabled={!usable || running} checked={picked.has(c.id)} onChange={(e) => setPicked((s) => { const n = new Set(s); if (e.target.checked) n.add(c.id); else n.delete(c.id); return n; })} />
                  <strong>{tr(c.title)}</strong> <span className="badge accent">{tr(PROVIDER_INFO[c.provider].label)}</span>
                </label>
                <p className="lab-line">{c.text}</p>
                <p className="muted small">{t("Listen for:")}{" "}{tr(c.listenFor)}. {tr(PROVIDER_INFO[c.provider].note)}.</p>
                {r?.state === "running" && <p className="muted" role="status">{t("Making this clip…")}</p>}
                {r?.state === "error" && <p className="err-text" role="alert">{r.error}</p>}
                {r?.state === "done" && r.url && (
                  <div className="row wrap">
                    <audio controls src={r.url} />
                    <span className="rate" role="group" aria-label={t("Rate {title}", { title: c.title })}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button key={n} aria-pressed={r.rating === n} onClick={() => patch(c.id, { rating: n })}>
                          {n}
                        </button>
                      ))}
                    </span>
                    <input type="text" placeholder={t("Note")} aria-label={t("Note for {title}", { title: c.title })} value={r.note ?? ""} onChange={(e) => patch(c.id, { note: e.target.value })} style={{ flex: 1, minWidth: 140 }} />
                  </div>
                )}
              </div>
            );
          })}
        </details>
      ))}
      <div className="bar">
        <span className="muted">{t("{n} clips selected · confirmation shows provider totals", { n: chosen.length })}</span>
        <span className="spacer" />
        {saved && <span className="muted small" role="status">{saved}</span>}
        <button onClick={async () => setSaved(await api.saveReport(buildReport(results, new Date().toISOString().slice(0, 10))).catch((e: Error) => e.message))} disabled={Object.keys(results).length === 0}>
          {t("Save report")}
        </button>
        {running ? (
          <button onClick={() => (stop.current = true)}>{t("Stop after this clip")}</button>
        ) : (
          <button className="primary" disabled={chosen.length === 0 || (chosen.some((c) => c.provider.startsWith("eleven") && c.provider !== "eleven-sfx") && !voice)} onClick={() => void run()}>{t("Run {n} clips…", { n: chosen.length })}</button>
        )}
      </div>
    </section>
  );
}
