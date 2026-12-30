import { t as tr } from "../i18n";
import { modelStatus } from "../modelStatus";
import { useEffect, useMemo, useState } from "react";
import { api, inApp, type ChatterboxRuntimeStatus, type LocalRuntimeStatus } from "../api";
import { useApp } from "../ctx";
import WazobiaSetup from "./WazobiaSetup";
import AcestepSetup from "./AcestepSetup";
import SfxSetup from "./SfxSetup";
import SetupWizard from "./SetupWizard";
import SetupCheck from "./SetupCheck";
import LocalEngineSetup from "./LocalEngineSetup";
import QwenControls from "./QwenControls";
import DirectorSetup from "./DirectorSetup";
import { CardArt } from "../cardArt";
import { MODEL_CATALOG, modelArt, recommendedModels, shortDescription, type HardwareProfile, type InstallState, type ModelKind } from "../models";

const GROUPS: { id: ModelKind; label: string }[] = [
  { id: "runtime", label: tr("Runtime") }, { id: "speech", label: tr("Voices & acting") }, { id: "audio", label: tr("Music") }, { id: "director", label: tr("AI Director") },
];

export default function Models() {
  const { confirmSpend, toast, go } = useApp();
  const [profile, setProfile] = useState<HardwareProfile>(() => browserProfile());
  const suggested = useMemo(() => recommendedModels(profile), [profile]);
  const [states, setStates] = useState<Record<string, InstallState>>({});
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [piperInstalled, setPiperInstalled] = useState(false);
  const [piperBusy, setPiperBusy] = useState(false);
  const [chatterboxRuntime, setChatterboxRuntime] = useState<ChatterboxRuntimeStatus | null>(null);
  const [chatterboxBusy, setChatterboxBusy] = useState(false);
  const [kokoroRuntime, setKokoroRuntime] = useState<LocalRuntimeStatus | null>(null);
  const [qwenRuntime, setQwenRuntime] = useState<LocalRuntimeStatus | null>(null);
  const openSource = (url: string) => { void import("@tauri-apps/plugin-opener").then(({ openUrl }) => openUrl(url)).catch(() => window.open(url, "_blank", "noopener")); };

  const refreshAll = () => {
    void api.modelHardware().then(setProfile).catch(() => undefined);
    void api.piperStatus().then((s) => setPiperInstalled(s.installed)).catch(() => undefined);
    void api.chatterboxRuntimeStatus().then(setChatterboxRuntime).catch(() => undefined);
    void api.kokoroRuntimeStatus().then(setKokoroRuntime).catch(() => undefined);
    void api.qwenRuntimeStatus().then(setQwenRuntime).catch(() => undefined);
    void api.modelStates(MODEL_CATALOG.map((m) => m.id)).then((rows) => setStates(Object.fromEntries(rows.map((r) => [r.id, r.state])))).catch(() => undefined);
  };
  useEffect(() => {
    refreshAll();
    if (!inApp()) return;
    let stop: (() => void) | undefined;
    void import("@tauri-apps/api/event").then(({ listen }) => listen<{ id: string; percent: number }>("model-download-progress", (e) => setProgress((p) => ({ ...p, [e.payload.id]: e.payload.percent })))).then((fn) => { stop = fn; });
    return () => stop?.();
  }, []);

  const installPiper = async () => {
    const ok = await confirmSpend({ title: tr("Install local speech engine?"), lines: ["Downloads the Piper speech engine (about 22 MB).", "Voice files are downloaded separately when you add them to your library.", "Piper runs locally and reads plain text; it does not support expressive acting or cloning."], download: true });
    if (!ok) return;
    setPiperBusy(true);
    try { await api.piperInstall(); const status = await api.piperStatus(); setPiperInstalled(status.installed); toast(status.installed ? "Piper installed. Choose a voice to download." : "Piper could not be verified.", !status.installed); }
    catch (e) { toast((e as Error).message, true); }
    finally { setPiperBusy(false); }
  };
  const downloadChatterbox = async () => {
    const ok = await confirmSpend({ title: tr("Download Chatterbox model files?"), lines: ["Downloads approximately 3.2 GB from Resemble AI’s Hugging Face repository.", "The model files are checked against pinned SHA-256 hashes.", "The separate Chatterbox runtime must also be installed from this page before the voice can run."], download: true });
    if (!ok) return;
    const id = "chatterbox-multilingual-v3";
    setStates((s) => ({ ...s, [id]: "downloading" }));
    try { const result = await api.modelInstall(id); setStates((s) => ({ ...s, [id]: result.state })); toast("Chatterbox model files downloaded and verified. A compatible runtime is also required."); }
    catch (e) { setStates((s) => ({ ...s, [id]: "error" })); toast((e as Error).message, true); }
  };
  const importChatterbox = async () => {
    const id = "chatterbox-multilingual-v3";
    setStates((s) => ({ ...s, [id]: "downloading" }));
    try { const result = await api.chatterboxImportDownloads(); setStates((s) => ({ ...s, [id]: result.state })); toast("Existing Chatterbox model files verified and added. A compatible runtime is also required."); }
    catch (e) { setStates((s) => ({ ...s, [id]: "error" })); toast((e as Error).message, true); }
  };
  const installChatterboxRuntime = async () => {
    const ok = await confirmSpend({ title: tr("Install Chatterbox runtime?"), lines: ["Creates a private Python environment inside Greenroom’s Documents folder.", "Downloads Chatterbox and its open-source dependencies. This can take several GB and several minutes.", "The default setup uses the reliable CPU runtime. Model files are downloaded separately."], download: true });
    if (!ok) return;
    setChatterboxBusy(true);
    try { const status = await api.chatterboxRuntimeInstall(); setChatterboxRuntime(status); toast(status.detail); }
    catch (e) { toast((e as Error).message, true); }
    finally { setChatterboxBusy(false); }
  };

  return (
    <section className="models-screen">
      <header className="models-hero">
        <div>
          <span className="eyebrow">{tr("LOCAL AI / PRIVATE BY DEFAULT")}</span>
          <h1>{tr("Model Center")}</h1>
          <p className="lede">{tr("Choose a model, read its official card, then install it in Greenroom when it is supported. Your models stay on your computer.")}</p>
        </div>
        <div className="hardware-orb" aria-label={tr("Hardware profile {tier}", { tier: profile.tier })}>
          <span>{profile.tier}</span><strong>{profile.accelerator}</strong><small>{tr("{memoryGb} GB memory", { memoryGb: profile.memoryGb })}</small>
        </div>
      </header>

      <div className="setup-strip" aria-label={tr("Local voice setup")}>
        <div><span className="eyebrow">{tr("START HERE")}</span><strong>{tr("Install a working local voice in two steps")}</strong><span>{piperInstalled ? tr("Piper is ready. Pick any voice from the library.") : tr("Install Piper, then download a voice from the library. No terminal required.")}</span></div>
        <div className="row wrap">{piperInstalled ? <button className="primary" onClick={() => go("voices")}>{tr("Browse local voices")}</button> : <button className="primary" disabled={piperBusy} onClick={() => void installPiper()}>{piperBusy ? tr("Installing Piper…") : tr("Install Piper")}</button>}<button onClick={() => go("voices")}>{tr("Voice library")}</button></div>
      </div>
      <SetupWizard profile={profile} onChanged={refreshAll} />
      <SetupCheck />
      <p className="muted small">{tr("{n} packages suit this computer. Model cards open in your browser so you can review licences, hardware requirements and provider-specific download terms before downloading.", { n: suggested.length })}</p>

      {GROUPS.map((group) => {
        const rows = MODEL_CATALOG.filter((m) => m.kind === group.id && m.id !== "whisper-large-v3-turbo");
        if (!rows.length) return null;
        if (group.id === "runtime") return <div className="model-group runtime-group" key={group.id}><h2>{tr("Local foundation")}</h2><article className="runtime-overview"><div><span className="eyebrow">{tr("LOCAL RUNTIME")}</span><h3>{tr("Everything stays on your computer")}</h3><p className="muted">{tr("Greenroom sets up a verified runtime only when an engine has an in-app installer. No separate “runtime” download is needed.")}</p></div><div className="runtime-points"><span>{tr("Private model folders")}</span><span>{tr("Background jobs")}</span><span>{tr("CPU, CUDA & Apple Silicon")}</span></div></article></div>;
        return <div className="model-group" key={group.id}>
          <h2>{tr(group.label)}</h2>
          <div className="model-grid">
            {rows.map((m) => {
              const state: InstallState = m.id === "kokoro-82m" ? (kokoroRuntime?.modelReady ? "installed" : "available") : m.id === "qwen3-tts-17b" ? (qwenRuntime?.modelReady ? "installed" : "available") : (states[m.id] ?? "available");
              const fits = tierRank(m.tier) <= tierRank(profile.tier);
              const setup = modelSetupLabel(m.id, state, m.id === "kokoro-82m" ? (kokoroRuntime?.installed ?? false) : m.id === "qwen3-tts-17b" ? (qwenRuntime?.installed ?? false) : (chatterboxRuntime?.installed ?? false));
              const art = modelArt(m);
              const st = modelStatus(m, state === "installed" ? "installed" : state, m.id === "kokoro-82m" ? (kokoroRuntime?.installed ?? false) : m.id === "qwen3-tts-17b" ? (qwenRuntime?.installed ?? false) : (chatterboxRuntime?.installed ?? false), profile);
              return <article className={`model-card ${m.experimental ? "experimental" : ""}`} key={m.id}>
                <div className="mc-art">
                  <CardArt seed={m.id} kind={art.kind} label={tr(art.label)} />
                  <span className={`tier tier-${m.tier}`}>{m.tier}</span>
                  {m.experimental && <span className="mc-flag">{tr("Experimental")}</span>}
                </div>
                <div className="mc-body">
                  <div className="mc-title"><h3>{m.name}</h3><p className="muted small">{m.maker}</p></div>
                  <p className="mc-desc">{shortDescription(tr(m.description))}</p>
                  <p className="mc-meta"><span>{tr("~{sizeGb} GB", { sizeGb: m.sizeGb })}</span><i aria-hidden="true" /><span>{fits ? tr("Should fit this PC") : tr("May need more memory")}</span></p>
                  <p className={`integration-state ${st.status === "ready" ? "ready" : setup.kind}`}><strong>{tr(st.label)}</strong> · {st.status === "installed" || st.status === "unsupported" || st.status === "ready" ? tr(st.detail) : setup.label}</p>
                  <details className="mc-more">
                    <summary>{tr("Details")}</summary>
                    <div className="stack">
                      {tr(m.description) !== shortDescription(tr(m.description)) && <p className="small">{tr(m.description)}</p>}
                      <div className="chips">{m.capabilities.slice(0, 6).map((c) => <span className="chip static" key={c}>{tr(c)}</span>)}</div>
                      {!!m.languages.length && <p className="muted small"><strong>{tr("Languages:")}</strong> {m.languages.map((x) => tr(x)).join(", ")}</p>}
                      {!!m.accents.length && <p className="muted small"><strong>{tr("Accent status:")}</strong> {m.accents.map((x) => tr(x)).join(", ")}</p>}
                      <p className="muted small"><strong>{tr("Licence:")}</strong> {tr(m.licence)}</p>
                      <p className="muted small"><strong>{tr("Needs:")}</strong>{" "}{tr("about")}{" "}{m.sizeGb}{" "}{tr("GB of disk,")}{" "}{m.memoryGb}{" "}{tr("GB of memory")}</p>
                      {m.id === "chatterbox-multilingual-v3" && chatterboxRuntime && <p className="muted small">{tr(chatterboxRuntime.detail)}</p>}
                      <div className="row wrap">
                        {m.id === "chatterbox-multilingual-v3" && state !== "installed" && <button className="sm" title={tr("Import files from Documents/Greenroom Local/Model Downloads/Chatterbox")} onClick={() => void importChatterbox()}>{tr("Use files I already downloaded")}</button>}
                        {m.sourceUrl && m.kind !== "director" && <button className="sm" onClick={() => openSource(m.sourceUrl)}>{tr("Model page ↗")}</button>}
                      </div>
                    </div>
                  </details>
                  <div className="model-bottom">
                  {state === "downloading" ? <div className="download-progress" title={tr("Progress for the current file")}><span style={{ width: `${progress[m.id] ?? 0}%` }} /><small>{progress[m.id] ?? 0}{tr("% file")}</small></div> :
                    m.id === "chatterbox-multilingual-v3" ? (!chatterboxRuntime?.installed ? <button className="primary" disabled={chatterboxBusy} onClick={() => void installChatterboxRuntime()}>{chatterboxBusy ? tr("Installing runtime…") : tr("Install local runtime")}</button> : state !== "installed" ? <button className="primary" onClick={() => void downloadChatterbox()}>{state === "error" ? tr("Retry download") : tr("Download model files")}</button> : <button className="primary" onClick={() => go("voices")}>{tr("Open Voices")}</button>) : m.id === "kokoro-82m" ? <LocalEngineSetup engine="kokoro" runtime={kokoroRuntime} onChanged={refreshAll} /> : m.id === "qwen3-tts-17b" ? <div className="stack"><LocalEngineSetup engine="qwen" runtime={qwenRuntime} onChanged={refreshAll} /><QwenControls ready={qwenRuntime?.modelReady ?? false} /></div> : m.id === "wazobia-voice" ? <WazobiaSetup installed={state === "installed"} percent={progress[m.id] ?? 0} onState={(next) => setStates((x) => ({ ...x, [m.id]: next }))} /> : m.id === "director-qwen3-4b" ? <DirectorSetup percent={progress[m.id] ?? 0} onState={(next) => setStates((x) => ({ ...x, [m.id]: next }))} /> : m.id === "stable-audio-open-small" ? <SfxSetup percent={progress[m.id] ?? 0} onState={(next) => setStates((x) => ({ ...x, [m.id]: next }))} /> : m.id === "ace-step-v1" ? <AcestepSetup state={state} percent={progress[m.id] ?? 0} onState={(next) => setStates((x) => ({ ...x, [m.id]: next }))} /> : m.id === "director-8b" ? <div className="row wrap"><button className="primary" onClick={() => go("settings")}>{tr("Set up AI Director")}</button><button className="sm" onClick={() => openSource(m.sourceUrl)}>{tr("Browse local models ↗")}</button></div> : <button className="sm" onClick={() => openSource(m.sourceUrl)}>{m.sourceLabel} ↗</button>}
                  </div>
                </div>
              </article>;
            })}
          </div>
        </div>;
      })}
      <div className="model-group model-next"><div className="engine-quick card"><div><span className="eyebrow">{tr("SOUND DESIGN")}</span><strong>{tr("Create effects in your project")}</strong><p className="muted small">{tr("SFX Studio generates and places effects directly on your timeline. No model-card research required.")}</p></div><button className="primary" onClick={() => go("sfx")}>{tr("Open SFX Studio")}</button></div></div>
    </section>
  );
}

function tierRank(t: "compact" | "standard" | "studio") { return t === "compact" ? 0 : t === "standard" ? 1 : 2; }

function modelSetupLabel(id: string, state: InstallState, runtimeInstalled: boolean) {
  if (id === "chatterbox-multilingual-v3") return state === "installed" && runtimeInstalled ? { kind: "ready", label: tr("default local voice") } : { kind: "setup", label: runtimeInstalled ? tr("next, the model files") : tr("two steps: runtime, then model files") };
  if (id === "wazobia-voice") return state === "installed" && runtimeInstalled ? { kind: "ready", label: tr("Ready · add its voices to your library") } : { kind: "setup", label: tr("needs a free Hugging Face account") };
  if (id === "director-qwen3-4b") return state === "installed" ? { kind: "ready", label: tr("Installed · selected as your Director in Engines") } : { kind: "setup", label: tr("one click, no account") };
  if (id === "stable-audio-open-small") return state === "installed" ? { kind: "ready", label: tr("Installed · pick it as the Sound engine in Engines") } : { kind: "setup", label: tr("needs a free Hugging Face account") };
  if (id === "ace-step-v1") return state === "installed" ? { kind: "ready", label: tr("Installed · make music in Timeline, Make music on this PC") } : { kind: "setup", label: tr("needs an NVIDIA graphics card") };
  if (id === "director-8b") return { kind: "setup", label: tr("Use the AI Director now with Kie · local GGUF support is a separate engine") };
  if (id === "kokoro-82m") return state === "installed" && runtimeInstalled ? { kind: "ready", label: tr("Set up · its voices are in your library") } : { kind: "setup", label: tr("one click sets it up") };
  if (id === "qwen3-tts-17b") return state === "installed" && runtimeInstalled ? { kind: "ready", label: tr("Set up · its voices are in your library") } : { kind: "setup", label: tr("one click; slow without a graphics card") };
  if (id === "greenroom-runtime") return { kind: "info", label: tr("Shared requirements · not a separate install") };
  return { kind: "link", label: tr("Official source link · not yet integrated") };
}

function browserProfile(): HardwareProfile {
  const platform = navigator.userAgent.includes("Mac") ? "macos" : navigator.userAgent.includes("Windows") ? "windows" : "unknown";
  const memoryGb = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 16;
  return { platform, memoryGb, accelerator: platform === "macos" ? "Apple Metal" : "Auto-detect GPU", vramGb: 0, tier: memoryGb >= 24 ? "studio" : memoryGb >= 12 ? "standard" : "compact" };
}
