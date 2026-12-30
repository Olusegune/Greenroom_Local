import { t as tr } from "../i18n";
import { pluralS } from "../i18n";
import { LanguagePicker } from "../LanguagePicker";
import { t } from "../i18n";
import { useEffect, useState } from "react";
import { ACCENTS, applyPalette, readPalette, savePalette } from "../palette";
import { api, type KeyName, type McpStatus } from "../api";
import { inworldCache } from "../finder";
import { ageBand } from "../avatarLibrary";
import type { VoiceEntry } from "../types";
import { useApp } from "../ctx";
import { lightChoice, lightOn, setLightChoice, type LightChoice } from "../lightmode";
import { checkForUpdates, installUpdate, useUpdates } from "../updates";
import { APP_VERSION } from "../version";

export default function Settings() {
  const { keys, refreshKeys, engines, saveEngines, saving } = useApp();
  const u = useUpdates();
  return (
    <section>
      <div>
        <h1>{t("Settings")}</h1>
        <p className="lede">{t("Your keys are saved in the Windows Credential Manager. Greenroom can use them but never shows them again, and never writes them to a file.")}</p>
      </div>
      <AppearanceSettings />
      <LightModeSettings />
      <div className="card appearance-card"><h2>{t("Language")}</h2><LanguagePicker /></div>
      <ColourSettings />
      <KeyCard mark="E" tone="e1" title={t("ElevenLabs")} hint={t("From elevenlabs.io, Developers, API keys. Used for speech, sound effects, voice design and cloning.")} fields={[["elevenlabs", "API key"]]} has={keys.elevenlabs} changed={refreshKeys} />
      <KeyCard mark="V" tone="e2" title={t("VoiceKiller")} hint={t("From voicekiller.com, API page. It needs both the API key and your user id.")} fields={[["voicekiller", "API key"], ["voicekiller-userid", "User id"]]} has={keys.voicekiller} changed={refreshKeys} />
      <KeyCard mark="I" tone="e4" title={t("Inworld")} hint={t("From the Inworld Portal, Settings, API keys: copy the Base64 credential and paste it here as it is. Used for Inworld voices, speech and cloning.")} fields={[["inworld", "Base64 credential"]]} has={keys.inworld} changed={refreshKeys} />
      <InworldConnection saved={keys.inworld} />
      <KeyCard mark="O" tone="e5" title={t("OpenAI")} hint={t("From platform.openai.com, API keys. Used only for the AI Director and for reading a script (never for voices). Each request is billed by OpenAI to your account.")} fields={[["openai", "API key"]]} has={keys.openai} changed={refreshKeys} />
      <KeyCard mark="G" tone="e2" title={t("Google Gemini")} hint={t("From Google AI Studio (aistudio.google.com), Get API key. Used only for the AI Director and for reading a script. Each request is billed to your Google account (some models have a free tier).")} fields={[["gemini", "API key"]]} has={keys.gemini} changed={refreshKeys} />
      <KeyCard mark="K" tone="e3" title={t("Kie")} hint={t("From kie.ai, API Key page. Used for Kie voices, sound effects, the AI Director and Suno music.")} fields={[["kie", "API key"]]} has={keys.kie} changed={refreshKeys} />
      <KieConnection saved={keys.kie} />

      <h2>{t("Other AI agents")}</h2>
      <McpSettings />
      <h2>{t("Model repository connections")}</h2>
      <KeyCard mark="H" tone="e5" title={t("Hugging Face")} hint={t("Create a read-only access token in Hugging Face settings. For gated models, first obtain access on the model page. Your token is stored in your system credential store.")} fields={[["huggingface", "read token"]]} has={keys.huggingface} changed={refreshKeys} />
      <HuggingFaceConnection saved={keys.huggingface} />
      <div className="card stack" id="updates">
        <div className="row between wrap">
          <span className="eng-id">
            <strong>{t("Updates")}</strong>
            <span className="muted small">
              {t("You have Greenroom")}{" "}{APP_VERSION}.{" "}
              {u.phase === "none" ? t("This is the newest version.") : u.phase === "available" && u.info ? t("Version {version} is available.", { version: u.info.version }) : u.phase === "checking" ? t("Looking…") : ""}
            </span>
          </span>
          {u.phase !== "available" && u.phase !== "installing" && (
            <button onClick={() => void checkForUpdates()} disabled={u.phase === "checking"}>
              {u.phase === "checking" ? t("Looking…") : t("Check for updates")}
            </button>
          )}
        </div>
        {u.phase === "error" && (
          <p className="err-text small" role="alert">
            {u.error}
          </p>
        )}
        {(u.phase === "available" || u.phase === "installing") && u.info && (
          <div className="update-box">
            <strong>{t("Greenroom {version}", { version: u.info.version })}</strong>
            {u.info.notes && <p className="muted small" style={{ whiteSpace: "pre-wrap", margin: "4px 0 0" }}>{u.info.notes}</p>}
            {u.phase === "installing" ? (
              <div style={{ marginTop: 10 }}>
                <div className="progress" aria-hidden="true">
                  <i style={{ width: u.progress < 0 ? "40%" : `${Math.round(u.progress * 100)}%` }} />
                </div>
                <p className="muted small" role="status">
                  {u.progress >= 1 ? t("Installing and restarting…") : u.progress < 0 ? t("Downloading…") : t("Downloading… {n}%", { n: Math.round(u.progress * 100) })}
                </p>
              </div>
            ) : (
              <div className="row wrap" style={{ marginTop: 10 }}>
                <button className="primary" onClick={() => void installUpdate()} disabled={saving === "saving"}>
                  {t("Download, install and restart")}
                </button>
                <span className="muted small">{t("Greenroom closes and opens again. Your projects are saved automatically first. The download is checked against Greenroom's signature and is refused if it does not match.")}</span>
              </div>
            )}
          </div>
        )}
        <label className="row small">
          <input type="checkbox" checked={engines.updateCheck !== false} onChange={(e) => saveEngines({ ...engines, updateCheck: e.target.checked })} />{" "}{t("Look for a new version when Greenroom starts")}
        </label>
        <p className="muted small">{t("Looking sends only an ordinary web request to GitHub (which can see your internet address). Nothing about you or your projects is sent, and nothing is ever installed unless you press the button.")}</p>
      </div>

      <div className="card stack">
        <h2>{t("Local first")}</h2>
        <label className="row small">
          <input type="checkbox" checked={engines.localFirst === true} onChange={(e) => saveEngines({ ...engines, localFirst: e.target.checked })} />{" "}{t("Prefer free voices on this computer for auditions")}
        </label>
        <p className="muted small">{t("With this on, a preset audition on a cloud voice plays a plain-read stand-in from a local voice (no internet, no cost). The stand-in is not the cloud voice: it is only a voice of similar language, gender and age. Hearing the real cloud voice is a separate button and still asks before it uses credits.")}</p>
      </div>

      <div className="card stack">
        <h2>{t("About")}</h2>
        <p className="muted small">{t("Greenroom {APP_VERSION}. Everything you make (projects, takes, voices, backups and exports) is kept on this computer in Documents\\Greenroom. Only the text of a line, a description or a style is sent to a provider, and only when you confirm.", { APP_VERSION: APP_VERSION })}</p>
      </div>
    </section>
  );
}

function LightModeSettings() {
  const [choice, setChoice] = useState<LightChoice>(lightChoice);
  const pick = (c: LightChoice) => { setLightChoice(c); setChoice(c); };
  const names: [LightChoice, string][] = [["auto", t("Automatic")], ["on", t("On")], ["off", t("Off")]];
  return <div className="card appearance-card"><div><h2>{t("Light mode")}</h2><p className="muted small">{t("Calmer screens for laptops and older computers. Automatic turns it on when the computer has little memory or few processor cores.")}</p><p className="muted small">{lightOn() ? t("Light mode is on.") : t("Light mode is off.")}</p></div><div className="appearance-options" role="group" aria-label={t("Light mode")}>{names.map(([id, name]) => <button key={id} className={choice === id ? "selected" : ""} aria-pressed={choice === id} onClick={() => pick(id)}>{name}</button>)}</div></div>;
}

function AppearanceSettings() {
  const [theme, setTheme] = useState(() => localStorage.getItem("greenroom-appearance") ?? "system");
  const apply = (next: string) => {
    setTheme(next); localStorage.setItem("greenroom-appearance", next);
    document.documentElement.dataset.theme = next === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : next;
  };
  return <div className="card appearance-card"><div><h2>{t("Appearance")}</h2><p className="muted small">{t("Choose a bright studio surface, a dark stage, or follow your computer.")}</p></div><div className="appearance-options" role="group" aria-label={t("Appearance")}><button className={theme === "light" ? "selected" : ""} onClick={() => apply("light")}>{t("Light")}</button><button className={theme === "dark" ? "selected" : ""} onClick={() => apply("dark")}>{t("Dark")}</button><button className={theme === "system" ? "selected" : ""} onClick={() => apply("system")}>{t("System")}</button></div></div>;
}

function ColourSettings() {
  const [p, setP] = useState(() => readPalette((k) => { try { return localStorage.getItem(k); } catch { return null; } }));
  const set = (next: typeof p) => { setP(next); savePalette(next); applyPalette(document.documentElement, next); };
  return <div className="card stack"><div><h2>{t("Colour")}</h2><p className="muted small">{t("Pick an accent and a surface. The change is instant and saved on this computer.")}</p></div>
    <div className="row wrap" role="group" aria-label={t("Accent colour")}>{ACCENTS.map((a) => <button key={a.id} className={p.accent === a.id ? "selected" : ""} aria-pressed={p.accent === a.id} title={tr(a.note)} onClick={() => set({ ...p, accent: a.id })}><span aria-hidden="true" style={{ display: "inline-block", width: 12, height: 12, borderRadius: "50%", background: a.swatch, marginRight: 8 }} />{tr(a.label)}</button>)}</div>
    <div className="row wrap" role="group" aria-label={t("Surface")}><button className={p.surface === "graphite" ? "selected" : ""} aria-pressed={p.surface === "graphite"} onClick={() => set({ ...p, surface: "graphite" })}>{t("Graphite (neutral)")}</button><button className={p.surface === "tinted" ? "selected" : ""} aria-pressed={p.surface === "tinted"} onClick={() => set({ ...p, surface: "tinted" })}>{t("Green-tinted (original)")}</button></div></div>;
}

function HuggingFaceConnection({ saved }: { saved: boolean }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const check = async () => { setBusy(true); setMessage(""); try { setMessage(`Connected as ${await api.huggingfaceCheck()}.`); } catch (e) { setMessage((e as Error).message); } finally { setBusy(false); } };
  return <div className="card stack"><div className="row wrap"><button disabled={!saved || busy} onClick={() => void check()}>{busy ? t("Checking…") : t("Check connection")}</button><button onClick={() => { void import("@tauri-apps/plugin-opener").then(({ openUrl }) => openUrl("https://huggingface.co/settings/tokens")); }}>{t("Create a Hugging Face token")}</button></div><p className="muted small">{t("The connection check sends only your token to Hugging Face. Saving or checking a token does not download a model. Advanced-model downloads and inference are still being integrated.")}</p>{message && <p role="status">{message}</p>}</div>;
}

/**
 * Lets another AI agent (Claude Desktop and others that speak MCP) drive Greenroom: give it a script or a brief and it plans and runs the
 * production. Off until switched on; local to this PC; protected by a token. It cannot approve voices, go past your spending limit or
 * deliver the final export: those stay with you in this window.
 */
function McpSettings() {
  const [st, setSt] = useState<McpStatus | null>(null);
  const [port, setPort] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void api.mcpStatus().then((s) => { setSt(s); setPort(String(s.port)); }).catch(() => undefined);
  }, []);
  const apply = async (enabled: boolean) => {
    setBusy(true);
    setMsg("");
    try {
      const s = await api.mcpSetEnabled(enabled, Number(port) || undefined);
      setSt(s);
      setMsg(enabled ? t("On. Listening at {url}", { url: s.url }) : "Off.");
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const copyConfig = async () => {
    try {
      const token = await api.mcpTokenReveal();
      const url = st?.url ?? "http://127.0.0.1:47821/mcp";
      const cfg = JSON.stringify({ mcpServers: { "greenroom-local": { type: "http", url, headers: { Authorization: `Bearer ${token}` } } } }, null, 2);
      await navigator.clipboard.writeText(cfg);
      setMsg(t("Copied. Paste it into the other program's MCP settings. It contains your access token: keep it private."));
    } catch (e) {
      setMsg((e as Error).message || t("Could not copy."));
    }
  };
  const reset = async () => {
    setBusy(true);
    try {
      await api.mcpResetToken();
      setMsg(t("A new token was made. The old one no longer works. Copy the settings again."));
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card stack">
      <div className="row between">
        <span className="eng-id">
          <strong>{t("Let other AI agents use Greenroom (MCP)")}</strong>
          <span className="muted small">{t("An agent such as Claude Desktop can create a project from your script, plan the production from a brief and run it. It runs only on this PC, needs the token below, and can never approve a voice, spend past your limit or deliver the final export: those wait for you in this window. Off by default.")}</span>
        </span>
        <span className={st?.running ? "badge ok" : "badge"}>{st?.running ? t("On") : t("Off")}</span>
      </div>
      <div className="row wrap">
        <label className="row small">{t("Port")}{" "}<input type="number" min={1024} max={65535} value={port} onChange={(e) => setPort(e.target.value)} aria-label={t("Port")} style={{ width: 90 }} disabled={busy} /></label>
        {st?.running ? <button onClick={() => void apply(false)} disabled={busy}>{t("Turn off")}</button> : <button className="primary" onClick={() => void apply(true)} disabled={busy}>{t("Turn on")}</button>}
        <button onClick={() => void copyConfig()} disabled={!st?.running}>{t("Copy the settings for the other program")}</button>
        <button className="sm" onClick={() => void reset()} disabled={busy || !st?.running}>{t("Make a new token")}</button>
      </div>
      {msg && <p className="muted small" role="status">{msg}</p>}
    </div>
  );
}

/** Free check of the Kie account: says how many credits are left. A speech or sound clip that fails with "Internal Error" is worth checking against this. */
function KieConnection({ saved }: { saved: boolean }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const check = async () => {
    setBusy(true);
    setMessage("");
    try {
      const n = await api.kieCredits();
      setMessage(`Connected. ${n.toLocaleString(undefined, { maximumFractionDigits: 2 })} credits left on this Kie account.`);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="row wrap" style={{ margin: "-4px 0 8px" }}>
      <button className="sm" disabled={!saved || busy} onClick={() => void check()}>{busy ? t("Checking…") : t("Check Kie credits")}</button>
      {message && <span className="muted small" role="status">{message}</span>}
    </div>
  );
}

function InworldConnection({ saved }: { saved: boolean }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const check = async () => {
    setBusy(true);
    setMessage("");
    try {
      const n = await api.inworldCheck();
      setMessage(`Connected. ${n} voice${n === 1 ? "" : pluralS} available to this key. Open Voices to browse them.`);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const { saveLibrary, library } = useApp();
  // Puts every Inworld voice in the library, so they show up in the voice pickers, Presets and Cast. Free: it only lists voices.
  const addAll = async () => {
    setBusy(true);
    setMessage("");
    try {
      const page = await api.voicesInworld();
      inworldCache.list = page.voices;
      const have = new Set(library.filter((v) => v.provider === "inworld").map((v) => v.id));
      const fresh: VoiceEntry[] = page.voices.filter((v) => !have.has(v.voiceId)).map((v) => {
        const age = ageBand(v.ageGroup);
        return { id: v.voiceId, name: v.displayName, provider: "inworld", source: v.source === "IVC" || v.source === "PVC" ? "cloned" : v.source === "TVD" ? "designed" : "library", language: v.language, accent: "", gender: v.gender.toLowerCase(), ...(age ? { age } : {}), notes: v.description, createdAt: new Date().toISOString() };
      });
      saveLibrary((l) => [...l, ...fresh.filter((f) => !l.some((x) => x.provider === "inworld" && x.id === f.id))]);
      setMessage(`Added ${fresh.length} Inworld voice${fresh.length === 1 ? "" : pluralS} to your library (${page.voices.length - fresh.length} were already there). Find them in Voices, Presets and the voice pickers.`);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const refresh = async () => {
    setBusy(true);
    setMessage("");
    try {
      const page = await api.voicesInworld();
      inworldCache.list = page.voices;
      setMessage(`Loaded ${page.voices.length} voice${page.voices.length === 1 ? "" : pluralS}${page.truncated ? " (the list was cut at a safe limit; narrow it in Voices)" : ""}.`);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card stack">
      <div className="row wrap">
        <button disabled={!saved || busy} onClick={() => void check()}>{busy ? t("Checking…") : t("Test Inworld connection")}</button>
        <button className="primary" disabled={!saved || busy} onClick={() => void addAll()}>{t("Add all my Inworld voices to my library")}</button>
        <button disabled={!saved || busy} onClick={() => void refresh()}>{t("Refresh voices")}</button>
        <button onClick={() => { void import("@tauri-apps/plugin-opener").then(({ openUrl }) => openUrl("https://platform.inworld.ai/")); }}>{t("Open the Inworld Portal")}</button>
      </div>
      <p className="muted small">{t("The test only lists your voices, so it costs nothing. The key belongs to one Inworld workspace; a workspace address alone cannot sign in. Use Remove above to disconnect.")}</p>
      {message && <p role="status">{message}</p>}
    </div>
  );
}

function KeyCard({ mark, tone, title, hint, fields, has, changed }: { mark: string; tone: string; title: string; hint: string; fields: [KeyName, string][]; has: boolean; changed: () => void }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const filled = fields.every(([n]) => (values[n] ?? "").trim());
  const save = async () => {
    try {
      for (const [n] of fields) await api.setKey(n, values[n] ?? "");
      setValues({});
      setMsg({ ok: true, text: "Saved." });
      changed();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  };
  const remove = async () => {
    try {
      for (const [n] of fields) await api.clearKey(n);
      setMsg({ ok: true, text: "Removed." });
      changed();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  };
  return (
    <div className="card stack">
      <div className="row between">
        <span className="row" style={{ gap: 14 }}>
          <span className={`eng-mark ${tone}`} aria-hidden="true">
            {mark}
          </span>
          <span className="eng-id">
            <strong>{title}</strong>
            <span className="muted small">{tr(hint)}</span>
          </span>
        </span>
        <span className={has ? "badge ok" : "badge"}>{has ? t("Saved") : t("Not added")}</span>
      </div>
      <div className="row wrap">
        {fields.map(([n, label]) => (
          <input key={n} type="password" autoComplete="off" spellCheck={false} aria-label={`${title} ${label}`} placeholder={has ? `New ${label === "API key" ? label : label.toLowerCase()} to replace` : `Paste ${label === "API key" ? label : label.toLowerCase()}`} value={values[n] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [n]: e.target.value }))} style={{ flex: 1, minWidth: 200 }} />
        ))}
        <button className="primary" disabled={!filled} onClick={save}>
          {t("Save")}
        </button>
        {has && (
          <button onClick={remove} className="danger">
            {t("Remove")}
          </button>
        )}
      </div>
      {msg && (
        <p role="status" className={msg.ok ? "ok-text small" : "err-text small"} style={{ marginTop: 8 }}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
