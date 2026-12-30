import { t as tr } from "./i18n";
import { syncPortraits } from "./portrait";
import { loadAvatars } from "./avatarState";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, type KeyStatus } from "./api";
import { History, keepWork } from "./history";
import { newProject, type Project, type VoiceEntry } from "./types";
import { parseScript, uid } from "./script";
import { DEFAULT_ENGINES_CFG, DEFAULT_PRICES, type EnginesCfg } from "./engines";
import { readLibraryMeta, readProjectCasting } from "./casting/persist";
import { estimateCost, spendLines, type SpendItem } from "./trust";

export type Tab = "home" | "write" | "cast" | "perform" | "listen" | "timeline" | "picture" | "export" | "studio" | "history" | "voices" | "review" | "presets" | "agent" | "models" | "engines" | "sfx" | "lab" | "settings" | "help";

export interface SpendAsk {
  title: string;
  lines: string[];
  /** When set, the sheet offers "do not ask again this session" for this kind of single action. */
  skipKey?: string;
  /** Shown in red when the work would pass the project budget. The owner can still go ahead. */
  warn?: string;
  /** A file download rather than a paid call: different words, no credits mentioned. */
  download?: boolean;
  /** A plain decision that spends nothing and downloads nothing (for example changing an approved voice). */
  neutral?: { text: string; confirm: string };
}

interface Ctx {
  tab: Tab;
  go: (t: Tab) => void;
  keys: KeyStatus;
  refreshKeys: () => void;
  engines: EnginesCfg;
  saveEngines: (c: EnginesCfg) => void;
  library: VoiceEntry[];
  saveLibrary: (next: VoiceEntry[] | ((current: VoiceEntry[]) => VoiceEntry[])) => void;
  project: Project | null;
  saving: "idle" | "saving" | "saved" | "error";
  openProject: (id: string) => Promise<void>;
  createProject: (name: string, script?: string) => Promise<void>;
  closeProject: () => void;
  /** Change the open project. `key` names the kind of change: a quick run with the same key is one undo step; "" never merges. */
  edit: (fn: (p: Project) => Project, key?: string) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** Put a whole earlier state of the project in place (for example a version). It can be undone. */
  replaceProject: (p: Project) => void;
  toast: (text: string, bad?: boolean) => void;
  confirmSpend: (a: SpendAsk) => Promise<boolean>;
  /** Cost lines and any over-budget warning for work about to be paid for, to add to a confirmation sheet. */
  priceLines: (items: SpendItem[]) => { lines: string[]; warn?: string };
  /** Record paid work in the project ledger, with an estimated cost from the owner's prices. */
  addLedger: (e: { kind: "speech" | "sound" | "director" | "design" | "sample" | "music"; engine: string; chars: number; items: SpendItem[]; note?: string }) => void;
}

const C = createContext<Ctx | null>(null);
export const useApp = () => {
  const c = useContext(C);
  if (!c) throw new Error("outside provider");
  return c;
};

export function Provider({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<Tab>("home");
  const [keys, setKeys] = useState<KeyStatus>({ elevenlabs: false, kie: false, voicekiller: false, inworld: false, huggingface: false, openai: false, gemini: false });
  const [library, setLibrary] = useState<VoiceEntry[]>([]);
  const [engines, setEngines] = useState<EnginesCfg>(DEFAULT_ENGINES_CFG);
  const [project, setProject] = useState<Project | null>(null);
  const [saving, setSaving] = useState<Ctx["saving"]>("idle");
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [ask, setAsk] = useState<{ a: SpendAsk; done: (ok: boolean) => void } | null>(null);
  const libRef = useRef<VoiceEntry[]>([]);
  const skipped = useRef(new Set<string>());
  const dirty = useRef(false);
  const projectRef = useRef<Project | null>(null);
  const hist = useRef(new History<Project>());
  const [, bump] = useState(0);
  const setP = useCallback((p: Project | null) => {
    projectRef.current = p;
    setProject(p);
  }, []);

  // Every main destination is its own workspace. Keeping an old scroll position
  // made destination headings appear missing after moving between long screens.
  useEffect(() => {
    const stage = document.querySelector<HTMLElement>(".stage");
    stage?.scrollTo({ top: 0, left: 0 });
  }, [tab]);

  const refreshKeys = useCallback(() => void api.keyStatus().then(setKeys).catch(() => undefined), []);
  useEffect(refreshKeys, [refreshKeys]);
  useEffect(() => void loadAvatars(), []);
  useEffect(() => void api.libraryLoad().then((raw) => { const l = readLibraryMeta(raw); libRef.current = l; setLibrary(l); }).catch(() => undefined), []);

  useEffect(() => void api.enginesLoad().then((c) => setEngines({ ...DEFAULT_ENGINES_CFG, ...c, localServer: { ...DEFAULT_ENGINES_CFG.localServer, ...(c.localServer ?? {}) } })).catch(() => undefined), []);

  const noteTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const noteHover = useRef(false);
  const clearNote = useCallback(() => { clearTimeout(noteTimer.current); setNote(null); }, []);
  const toast = useCallback((text: string, bad = false) => {
    clearTimeout(noteTimer.current);
    setNote({ text, bad });
    // A long message needs time to read: errors stay at least 12 s and longer ones about 60 ms a character. Hovering or focusing the box holds it.
    const ms = bad ? Math.min(30000, Math.max(12000, text.length * 60)) : 3500;
    const tick = () => { if (noteHover.current) { noteTimer.current = setTimeout(tick, 1500); return; } setNote((n) => (n?.text === text ? null : n)); };
    noteTimer.current = setTimeout(tick, ms);
  }, []);

  // Escape: first the message box, then the topmost open dialog (through its own Cancel / Close / Done button, so each dialog's own clean-up runs).
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (document.querySelector(".toast")) { clearNote(); return; }
      const scrims = [...document.querySelectorAll<HTMLElement>(".scrim:not([data-esc])")];
      const top = scrims[scrims.length - 1];
      if (!top) return;
      const buttons = [...top.querySelectorAll<HTMLButtonElement>(".dialog button")];
      const btn = buttons.find((b) => /^(close|cancel|done|not now|back)\b/i.test(b.textContent?.trim() ?? "") || b.getAttribute("aria-label")?.toLowerCase().startsWith("close"));
      if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [clearNote]);

  const saveEngines = useCallback(
    (c: EnginesCfg) => {
      setEngines(c);
      api.enginesSave(c).catch((e: Error) => toast(e.message, true));
    },
    [toast],
  );

  syncPortraits(library);
  const saveLibrary = useCallback(
    (next: VoiceEntry[] | ((current: VoiceEntry[]) => VoiceEntry[])) => {
      // Always work from the latest list, so two quick changes cannot overwrite each other.
      const v = typeof next === "function" ? next(libRef.current) : next;
      libRef.current = v;
      setLibrary(v);
      api.librarySave(v).catch((e: Error) => toast(e.message, true));
    },
    [toast],
  );

  const edit = useCallback(
    (fn: (p: Project) => Project, key = "auto") => {
      const cur = projectRef.current;
      if (!cur) return;
      // A key starting with ~ is work that was paid for (a take, a ledger line): it is saved but is not an undo step.
      // A new take also ends the undo history, so no undo can ever leave a take without the line it belongs to. Versions
      // (History screen) still go further back.
      if (key === "~take") hist.current.clear();
      else if (!key.startsWith("~")) hist.current.record(cur, key, Date.now());
      dirty.current = true;
      setP({ ...fn(cur), updatedAt: new Date().toISOString() });
      bump((n) => n + 1);
    },
    [setP],
  );

  const travel = useCallback(
    (to: (cur: Project) => Project | null) => {
      const cur = projectRef.current;
      if (!cur) return;
      const next = to(cur);
      if (!next) return;
      dirty.current = true;
      setP({ ...keepWork(cur, next), updatedAt: new Date().toISOString() });
      bump((n) => n + 1);
    },
    [setP],
  );
  const undo = useCallback(() => travel((cur) => hist.current.undo(cur)), [travel]);
  const redo = useCallback(() => travel((cur) => hist.current.redo(cur)), [travel]);
  const replaceProject = useCallback(
    (p: Project) => {
      const cur = projectRef.current;
      if (!cur) return;
      hist.current.record(cur, "", Date.now());
      dirty.current = true;
      setP({ ...keepWork(cur, { ...p, id: cur.id }), updatedAt: new Date().toISOString() });
      bump((n) => n + 1);
    },
    [setP],
  );

  // Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y work anywhere except inside a text box, which has its own undo.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) (e.preventDefault(), undo());
      else if ((key === "z" && e.shiftKey) || key === "y") (e.preventDefault(), redo());
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [undo, redo]);

  // Autosave shortly after the last change. Takes are written the moment they are made, so this only holds the plan.
  useEffect(() => {
    if (!project || !dirty.current) return;
    setSaving("saving");
    const t = setTimeout(() => {
      api
        .projectSave(project)
        .then(() => (dirty.current = false, setSaving("saved")))
        .catch((e: Error) => (setSaving("error"), toast("Could not save: " + e.message, true)));
    }, 600);
    return () => clearTimeout(t);
  }, [project, toast]);

  const openProject = useCallback(
    async (id: string) => {
      try {
        const p = readProjectCasting(await api.projectLoad(id));
        dirty.current = false;
        hist.current.clear();
        setP(p);
        bump((n) => n + 1);
        setSaving("idle");
        setTab("write");
        // Anchor the state as opened, and make the daily backup if it is due. Neither blocks the screen.
        void api.versionSave(id, "opened").catch(() => undefined);
        void api.backupAuto(id).catch(() => undefined);
      } catch (e) {
        toast((e as Error).message, true);
      }
    },
    [toast, setP],
  );

  const createProject = useCallback(
    async (name: string, script?: string) => {
      const now = new Date().toISOString();
      let p = newProject("p-" + uid(), name.trim() || "Untitled project", now);
      if (script) { const parsed = parseScript(script, [], []); p = { ...p, script, scenes: parsed.scenes, characters: parsed.characters, lines: parsed.lines }; }
      try {
        await api.projectSave(p);
        dirty.current = false;
        hist.current.clear();
        setP(p);
        bump((n) => n + 1);
        setSaving("saved");
        setTab("write");
      } catch (e) {
        toast((e as Error).message, true);
      }
    },
    [toast, setP],
  );

  const closeProject = useCallback(() => {
    if (projectRef.current) void api.versionSave(projectRef.current.id, "closed").catch(() => undefined);
    hist.current.clear();
    setP(null);
    bump((n) => n + 1);
    setTab("home");
  }, [setP]);

  const confirmSpend = useCallback((a: SpendAsk) => {
    // A budget warning is never skipped, even if the owner chose not to be asked again for single items.
    if (a.skipKey && !a.warn && skipped.current.has(a.skipKey)) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => setAsk({ a, done: resolve }));
  }, []);

  const priceLines = useCallback((items: SpendItem[]) => spendLines(engines.prices ?? DEFAULT_PRICES, items, project?.budget, project?.ledger), [engines.prices, project?.budget, project?.ledger]);

  const addLedger = useCallback(
    (e: { kind: "speech" | "sound" | "director" | "design" | "sample" | "music"; engine: string; chars: number; items: SpendItem[]; note?: string }) => {
      const cost = estimateCost(engines.prices ?? DEFAULT_PRICES, e.items).cost;
      edit((p) => ({ ...p, ledger: [...(p.ledger ?? []), { at: new Date().toISOString(), kind: e.kind, engine: e.engine, chars: e.chars, cost, note: e.note }] }), "~ledger");
    },
    [engines.prices, edit],
  );

  const value = useMemo<Ctx>(
    () => ({ tab, go: setTab, keys, refreshKeys, engines, saveEngines, library, saveLibrary, project, saving, openProject, createProject, closeProject, edit, undo, redo, canUndo: hist.current.canUndo(), canRedo: hist.current.canRedo(), replaceProject, toast, confirmSpend, priceLines, addLedger }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tab, keys, refreshKeys, engines, saveEngines, library, saveLibrary, project, saving, openProject, createProject, closeProject, edit, undo, redo, replaceProject, toast, confirmSpend, priceLines, addLedger],
  );

  return (
    <C.Provider value={value}>
      {children}
      {note && (
        <div className={note.bad ? "toast err" : "toast"} role={note.bad ? "alert" : "status"} onMouseEnter={() => { noteHover.current = true; }} onMouseLeave={() => { noteHover.current = false; }} onFocus={() => { noteHover.current = true; }} onBlur={() => { noteHover.current = false; }}>
          <span className="toast-text">{note.text}</span>
          <button className="toast-x" aria-label={tr("Dismiss this message")} title={tr("Dismiss (Esc)")} onClick={clearNote}>✕</button>
        </div>
      )}
      {ask && <SpendSheet ask={ask.a} onDone={(ok, skip) => (skip && ask.a.skipKey && skipped.current.add(ask.a.skipKey), ask.done(ok), setAsk(null))} />}
    </C.Provider>
  );
}

function SpendSheet({ ask, onDone }: { ask: SpendAsk; onDone: (ok: boolean, skip: boolean) => void }) {
  const [skip, setSkip] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onDone(false, false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onDone]);
  return (
    <div className="scrim" role="presentation" data-esc>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="spend-t">
        <h2 id="spend-t">{tr(ask.title)}</h2>
        {ask.warn && <p className="note err" role="alert">{ask.warn}</p>}
        <p className="muted">{ask.neutral ? ask.neutral.text : ask.download ? tr("This downloads files to this computer. Nothing is sent from your project.") : tr("This sends text to the provider and uses credits on your own account. Greenroom cannot see your price, so check your plan if unsure.")}</p>
        <ul>
          {ask.lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        {ask.skipKey && (
          <label className="row small muted">
            <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} />{" "}{tr("Do not ask again for single items this session")}
          </label>
        )}
        <div className="row end" style={{ marginTop: 16 }}>
          <button onClick={() => onDone(false, false)}>{tr("Cancel")}</button>
          <button className="primary" autoFocus onClick={() => onDone(true, skip)}>
            {ask.neutral ? ask.neutral.confirm : ask.download ? tr("Download") : ask.warn ? tr("Go over budget and continue") : tr("Go ahead and use credits")}
          </button>
        </div>
      </div>
    </div>
  );
}
