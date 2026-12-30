import { t as tr } from "../i18n";
import { t } from "../i18n";
import type { DirectorEngine } from "../engines";
import { useEffect, useState } from "react";
import { api, type LlmModels, type PiperStatus } from "../api";
import { useApp } from "../ctx";
import { useLocalSfxReady } from "../localSfx";
import { useLocalDirectorReady } from "../localDirector";
import { INWORLD_MODELS } from "../inworld";
import { ENGINES, QUALITIES, SOUND_ENGINES, directorReady, soundEngineOf, soundReady, type ElevenModel, type ElevenSfxModel, type InworldModel, type Quality, type SoundEngine } from "../engines";
import { Note, useBusy } from "../ui";
import { BASIS_LABEL } from "../trust";
import type { ConsentBasis } from "../types";

/** One engine: a folded card with its mark, name and status always visible, and its settings inside. */
function EngineCard({ mark, tone, title, status, ok, blurb, children, open }: { mark: string; tone: string; title: string; status: string; ok?: boolean; blurb: string; children?: React.ReactNode; open?: boolean }) {
  return (
    <details className="card eng fold" open={open}>
      <summary>
        <span className={`eng-mark ${tone}`} aria-hidden="true">
          {mark}
        </span>
        <span className="eng-id">
          <strong>{title}</strong>
          <span className="muted small">{tr(blurb)}</span>
        </span>
        <span className={ok ? "badge ok" : "badge"}>{status}</span>
      </summary>
      <div className="stack eng-body">{children}</div>
    </details>
  );
}

export default function Engines() {
  const localSfx = useLocalSfxReady();
  const localDirector = useLocalDirectorReady();
  const [llm, setLlm] = useState<LlmModels | null>(null);
  useEffect(() => {
    void api.llmModels().then(setLlm).catch(() => undefined);
  }, []);
  const { keys, engines, saveEngines, go } = useApp();
  return (
    <section>
      <div>
        <h1>{t("Engines")}</h1>
        <p className="lede">{t("An engine is where a voice comes from. Each voice belongs to one engine, so choosing a voice in Cast chooses the engine. Set up the ones you want here.")}</p>
      </div>
      <div className="engine-quick card">
        <div><strong>{t("Quick setup")}</strong><p className="muted small">{t("Piper is the offline starting point. Cloud engines stay optional and use your own accounts.")}</p></div>
        <div className="row wrap"><button className="primary" onClick={() => go("voices")}>{t("Find local voices")}</button><button onClick={() => go("settings")}>{t("Manage connections")}</button><button className="sm" onClick={() => go("lab")}>{t("Test voices")}</button></div>
      </div>

      <EngineCard mark="E" tone="e1" title={tr(ENGINES.elevenlabs.label)} status={keys.elevenlabs ? t("Key saved") : t("Needs a key")} ok={keys.elevenlabs} blurb={t("Speech, sound effects, voice design and cloning")}>
        <p className="muted small">{tr(ENGINES.elevenlabs.blurb)}</p>
        <div className="row wrap">
          <label className="field" style={{ maxWidth: 320, flex: 1 }}>
            {t("Speech model")}
            <select value={engines.elevenModel} onChange={(e) => saveEngines({ ...engines, elevenModel: e.target.value as ElevenModel })}>
              <option value="eleven_v4">{t("Eleven v4 (newest, best)")}</option>
              <option value="eleven_v3">{t("Eleven v3")}</option>
            </select>
          </label>
          <label className="field" style={{ maxWidth: 420, flex: 1 }}>
            {t("Audio quality")}
            <select value={engines.quality ?? "standard"} onChange={(e) => saveEngines({ ...engines, quality: e.target.value as Quality })}>
              {QUALITIES.map((q) => (
                <option key={q.id} value={q.id}>
                  {tr(q.label)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="muted small">{tr(QUALITIES.find((q) => q.id === (engines.quality ?? "standard"))?.note)}{" "}{t("Lossless sources keep a 24-bit export clean; an MP3 source cannot gain detail it does not have.")}</p>
        {!keys.elevenlabs && (
          <div>
            <button onClick={() => go("settings")}>{t("Add the key in Settings")}</button>
          </div>
        )}
      </EngineCard>

      <EngineCard mark="I" tone="e4" title={tr(ENGINES.inworld.label)} status={keys.inworld ? t("Connected") : t("Needs a key")} ok={keys.inworld} blurb={t("Cloud voices in 200+ languages, instant cloning, delivery steering")}>
        <p className="muted small">{t("{blurb} Greenroom sends a written direction as an English instruction on Inworld TTS 2, and laughs, sighs, coughs and breaths as the non-verbal tags Inworld documents. Anything else a line asks for is listed before you pay, never dropped silently. Hear a voice by ear before you rely on it.", { blurb: ENGINES.inworld.blurb })}</p>
        <label className="field" style={{ maxWidth: 360 }}>
          {t("Inworld model")}
          <select value={engines.inworldModel ?? "inworld-tts-2"} onChange={(e) => saveEngines({ ...engines, inworldModel: e.target.value as InworldModel })}>
            {INWORLD_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {tr(m.label)}
              </option>
            ))}
          </select>
        </label>
        <p className="muted small">{tr(INWORLD_MODELS.find((m) => m.id === (engines.inworldModel ?? "inworld-tts-2"))?.blurb)}{" "}{t("Output is requested as 48 kHz WAV. Enter your price per 1,000 characters in Studio to see costs; Greenroom does not know Inworld pricing.")}</p>
        {!keys.inworld && (
          <div>
            <button onClick={() => go("settings")}>{t("Add the key in Settings")}</button>
          </div>
        )}
      </EngineCard>
      <Simple mark="V" tone="e2" title={tr(ENGINES.voicekiller.label)} ready={keys.voicekiller} short={t("About two thousand voices; no inline sound tags")} blurb={tr(ENGINES.voicekiller.blurb)} extra={<VkClone />} />
      <Simple mark="K" tone="e3" title={tr(ENGINES.kie.label)} ready={keys.kie} short={t("Preset voices, sound effects, the AI Director and Suno music")} blurb={tr(ENGINES.kie.blurb)} />
      <EngineCard mark="D" tone="e5" title={t("AI Director")} status={engines.directorEngine === "local" ? t("On this PC") : engines.directorEngine === "openai" ? "OpenAI" : engines.directorEngine === "gemini" ? t("Gemini") : t("Kie")} ok={directorReady(engines, keys, localDirector)} blurb={t("Suggests emotion, sounds and notes for every line")}>
        <p className="muted small">{t("The Director reads your script and suggests how each line should be performed. It only suggests: you review before anything changes. Choose where it runs.")}</p>
        <label className="field" style={{ maxWidth: 360 }}>
          {t("Director engine")}
          <select value={engines.directorEngine ?? "kie"} onChange={(e) => saveEngines({ ...engines, directorEngine: e.target.value as DirectorEngine, directorModel: undefined })}>
            <option value="kie">{t("Kie text model (cloud, uses credits)")}{keys.kie ? "" : t(" (needs a key)")}</option>
            <option value="openai">{t("OpenAI (cloud, billed by OpenAI)")}{keys.openai ? "" : t(" (needs a key)")}</option>
            <option value="gemini">{t("Google Gemini (cloud, billed by Google)")}{keys.gemini ? "" : t(" (needs a key)")}</option>
            <option value="local">{t("Local Director (on this PC, free)")}{localDirector ? "" : t(" (install in Model Center)")}</option>
          </select>
        </label>
        {(engines.directorEngine === "openai" || engines.directorEngine === "gemini") && llm && (
          <label className="field" style={{ maxWidth: 360 }}>
            {t("Model")}
            <select value={engines.directorModel ?? ""} onChange={(e) => saveEngines({ ...engines, directorModel: e.target.value || undefined })}>
              <option value="">{t("Default ({default})", { default: llm[engines.directorEngine].default })}</option>
              {llm[engines.directorEngine].models.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
        )}
        {(engines.directorEngine === "openai" || engines.directorEngine === "gemini") && <p className="muted small">{t("Your script text is sent to")}{" "}{engines.directorEngine === "openai" ? t("OpenAI") : t("Google")}{" "}{t("for each request and billed to your own account there. Greenroom shows a cost sheet first and only sends after you agree. Model names come from the provider's own list (checked 2026-11-08) and can change.")}</p>}
        {!directorReady(engines, keys, localDirector) && (
          <div>{engines.directorEngine === "local" ? <button onClick={() => go("models")}>{t("Install in Model Center")}</button> : <button onClick={() => go("settings")}>{t("Add the key in Settings")}</button>}</div>
        )}
      </EngineCard>
      <EngineCard mark="S" tone="e4" title={t("Sound clips and atmosphere")} status={soundEngineOf(engines).label.split(" ")[0] ?? ""} ok={soundReady(soundEngineOf(engines), keys, localSfx)} blurb={t("Which engine makes sneezes, doors and the background")}>
        <p className="muted small">{t("Which engine makes sneezes, doors, footsteps and the background atmosphere. This is separate from the voices, so a project can speak with one engine and make its sounds with another.")}</p>
        <label className="field" style={{ maxWidth: 360 }}>
          {t("Sound engine")}
          <select value={soundEngineOf(engines).id} onChange={(e) => saveEngines({ ...engines, soundEngine: e.target.value as SoundEngine })}>
            {SOUND_ENGINES.map((s) => (
              <option key={s.id} value={s.id}>
                {tr(s.label)}
                {soundReady(s, keys, localSfx) ? "" : s.key === "local" ? t(" (install in Model Center)") : t(" (needs a key)")}
              </option>
            ))}
          </select>
        </label>
        {soundEngineOf(engines).id === "elevenlabs" && (
          <label className="field" style={{ maxWidth: 360 }}>
            {t("ElevenLabs sound model")}
            <select value={engines.elevenSfxModel ?? "eleven_text_to_sound_v3"} onChange={(e) => saveEngines({ ...engines, elevenSfxModel: e.target.value as ElevenSfxModel })}>
              <option value="eleven_text_to_sound_v3">{t("Sound Effects v3 — recommended")}</option>
              <option value="eleven_text_to_sound_v2">{t("Sound Effects v2 — fallback")}</option>
            </select>
          </label>
        )}
        <div className="row wrap">
          <button className="primary" onClick={() => go("sfx")}>{t("Open SFX Studio")}</button>
          <span className="muted small">{t("Create, audition and place an effect directly on a script line.")}</span>
        </div>
        {!soundReady(soundEngineOf(engines), keys, localSfx) && (
          <div>
            {soundEngineOf(engines).key === "local" ? <button onClick={() => go("models")}>{t("Install in Model Center")}</button> : <button onClick={() => go("settings")}>{t("Add the key in Settings")}</button>}
          </div>
        )}
        <p className="muted small">{t("Music is added from files on the Timeline. Making music with an engine such as Suno is not built yet.")}</p>
      </EngineCard>

      <Piper />
      <LocalServer />
    </section>
  );
}

function Simple({ title, ready, blurb, short, extra, mark, tone }: { title: string; ready: boolean; blurb: string; short: string; extra?: React.ReactNode; mark: string; tone: string }) {
  const { go } = useApp();
  return (
    <EngineCard mark={mark} tone={tone} title={title} status={ready ? t("Key saved") : t("Needs a key")} ok={ready} blurb={short}>
      <p className="muted small">{tr(blurb)}</p>
      {!ready && (
        <div>
          <button onClick={() => go("settings")}>{t("Add the key in Settings")}</button>
        </div>
      )}
      {ready && extra}
    </EngineCard>
  );
}

function VkClone() {
  const { library, saveLibrary, toast } = useApp();
  const [name, setName] = useState("");
  const [who, setWho] = useState("");
  const [basis, setBasis] = useState<ConsentBasis | "">("");
  const register = () => {
    const n = name.trim();
    if (!n || !who.trim() || !basis) return;
    if (library.some((v) => v.id === n && v.provider === "voicekiller")) return toast(`${n} is already in your library.`);
    saveLibrary((l) => [...l, { id: n, name: n, provider: "voicekiller", vkClone: true, source: "cloned", language: "", accent: "", gender: "", notes: "Cloned on voicekiller.com", createdAt: new Date().toISOString(), consent: { speaker: who.trim(), basis, reference: "", date: new Date().toISOString().slice(0, 10) } }]);
    toast(`${n} registered.`);
    setName("");
    setWho("");
    setBasis("");
  };
  return (
    <div className="stack">
      <h3>{t("A voice you cloned on voicekiller.com")}</h3>
      <p className="muted small">{t("Clones cannot be created through their API, so register one here by the exact name you gave it on their website.")}</p>
      <div className="row">
        <input type="text" aria-label={t("Clone name on VoiceKiller")} placeholder={t("Exact name of the clone")} value={name} onChange={(e) => setName(e.target.value)} style={{ flex: 1 }} />
        <button disabled={!name.trim() || !who.trim() || !basis} onClick={register}>
          {t("Register clone")}
        </button>
      </div>
      <div className="row wrap">
        <input type="text" aria-label={t("Whose voice is the clone")} placeholder={t("Whose voice it is")} value={who} onChange={(e) => setWho(e.target.value)} style={{ flex: 1, minWidth: 160 }} />
        <select aria-label={t("Basis for using the clone")} value={basis} onChange={(e) => setBasis(e.target.value as ConsentBasis)}>
          <option value="">{t("Basis for using it…")}</option>
          {(["self", "permission", "licence", "other"] as ConsentBasis[]).map((b) => (
            <option key={b} value={b}>
              {tr(BASIS_LABEL[b])}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function Piper() {
  const { go, confirmSpend, toast } = useApp();
  const { busy, run } = useBusy();
  const [st, setSt] = useState<PiperStatus | null>(null);
  const refresh = () => void api.piperStatus().then(setSt).catch(() => setSt({ installed: false, voices: [] }));
  useEffect(refresh, []);

  const install = async () => {
    const ok = await confirmSpend({ title: t("Install Piper?"), lines: ["Downloads the Piper program (22 MB) from its official GitHub release", "Greenroom checks it matches the version it was tested with before using it", "Nothing is sent from your projects"], download: true });
    if (!ok) return;
    await run(async () => {
      try {
        await api.piperInstall();
        toast("Piper installed.");
        refresh();
      } catch (e) {
        toast((e as Error).message, true);
      }
    });
  };
  const remove = async (k: string) => {
    try {
      await api.piperRemoveVoice(k);
      refresh();
    } catch (e) {
      toast((e as Error).message, true);
    }
  };

  return (
    <EngineCard mark="P" tone="e5" title={tr(ENGINES.piper.label)} status={st?.installed ? t("Installed") : t("Not installed")} ok={!!st?.installed} blurb={t("Free, runs on this computer, no internet needed")}>
      <p className="muted small">{t("{blurb} Each voice has its own licence, shown in its model card on the Piper voices page.", { blurb: ENGINES.piper.blurb })}</p>
      <div className="row wrap">
        {!st?.installed && (
          <button className="primary" disabled={busy} onClick={() => void install()}>
            {busy ? t("Installing…") : t("Install Piper (22 MB)")}
          </button>
        )}
        <button onClick={() => go("voices")}>{t("Find Piper voices")}</button>
      </div>
      {st && st.voices.length > 0 && (
        <div className="stack">
          <h3>{t("Downloaded voices")}</h3>
          {st.voices.map((k) => (
            <div key={k} className="row between">
              <code>{k}</code>
              <button className="sm ghost danger" onClick={() => void remove(k)}>
                {t("Delete files")}
              </button>
            </div>
          ))}
        </div>
      )}
    </EngineCard>
  );
}

function LocalServer() {
  const { engines, saveEngines, library, saveLibrary, toast } = useApp();
  const { busy, run } = useBusy();
  const [cfg, setCfg] = useState(engines.localServer);
  const [voices, setVoices] = useState<string[] | null>(null);
  const [typed, setTyped] = useState("");
  useEffect(() => setCfg(engines.localServer), [engines.localServer]);

  const add = (name: string) => {
    const n = name.trim();
    if (!n) return;
    if (library.some((v) => v.id === n && v.provider === "local")) return toast(`${n} is already in your library.`);
    saveLibrary((l) => [...l, { id: n, name: n, provider: "local", source: "library", language: "", accent: "", gender: "", notes: "From my local server", createdAt: new Date().toISOString() }]);
    toast(`${n} added.`);
  };
  const test = () =>
    run(async () => {
      saveEngines({ ...engines, localServer: cfg });
      try {
        setVoices(await api.localVoices());
      } catch (e) {
        setVoices(null);
        toast((e as Error).message, true);
      }
    });

  return (
    <EngineCard mark="L" tone="e6" title={tr(ENGINES.local.label)} status={t("Optional")} blurb={t("Your own speech server on this computer")}>
      <p className="muted small">{tr(ENGINES.local.blurb)}{" "}{t("It must speak the OpenAI-style speech API (")}<code>/v1/audio/speech</code>{t(") and run on this computer. For privacy, only 127.0.0.1 and localhost addresses are accepted.")}</p>
      <div className="row wrap" aria-label={t("Local server presets")}>
        <span className="muted small">{t("Presets:")}</span>
        <button className="sm" onClick={() => setCfg({ url: "http://127.0.0.1:8880", model: "kokoro" })}>{t("Kokoro server")}</button>
        <button className="sm" onClick={() => setCfg({ url: "http://127.0.0.1:8000", model: "qwen3-tts" })}>{t("Qwen3-TTS server")}</button>
      </div>
      <div className="row wrap">
        <label className="field" style={{ flex: 2, minWidth: "min(220px, 100%)" }}>
          {t("Address")}
          <input type="text" value={cfg.url} onChange={(e) => setCfg({ ...cfg, url: e.target.value })} placeholder={t("http://127.0.0.1:8880")} />
        </label>
        <label className="field" style={{ flex: 1, minWidth: "min(140px, 100%)" }}>
          {t("Model name")}
          <input type="text" value={cfg.model} onChange={(e) => setCfg({ ...cfg, model: e.target.value })} placeholder="kokoro" />
        </label>
        <div style={{ alignSelf: "end" }}>
          <button onClick={() => void test()} disabled={busy}>
            {busy ? t("Checking…") : t("Save and check")}
          </button>
        </div>
      </div>
      {voices && (
        <div className="stack">
          <Note kind="ok">{voices.length === 1 ? t("The server answered with {n} voice.", { n: voices.length }) : t("The server answered with {n} voices.", { n: voices.length })}</Note>
          <div className="chips">
            {voices.slice(0, 60).map((v) => (
              <button key={v} className="chip" aria-pressed="false" onClick={() => add(v)}>
                + {v}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="row">
        <input type="text" aria-label={t("Add a voice by name")} placeholder={t("Or type a voice name to add")} value={typed} onChange={(e) => setTyped(e.target.value)} style={{ flex: 1 }} />
        <button
          disabled={!typed.trim()}
          onClick={() => {
            add(typed);
            setTyped("");
          }}
        >
          {t("Add voice")}
        </button>
      </div>
    </EngineCard>
  );
}
