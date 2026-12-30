import { t as tr } from "./i18n";
import VoiceReview from "./screens/VoiceReview";
import { useEffect, useRef, useState } from "react";
import { api, inApp } from "./api";
import { engineChip } from "./engineStatus";
import MenuBar from "./MenuBar";
import { buildMenus, shortcutFor } from "./menus";
import { APP_VERSION } from "./version";
import { Provider, useApp, type Tab } from "./ctx";
import { Book, Cast as CastIcon, Chip, ChevronLeft, ChevronRight, Clock, Cube, Direct, Export as ExportIcon, Eye, Gear, Home as HomeIcon, Shield, Mark, Script, Sparkle, Speaker, Timeline as TimelineIcon, Voices as VoicesIcon } from "./icons";
import Cast from "./screens/Cast";
import Engines from "./screens/Engines";
import Export from "./screens/Export";
import Home from "./screens/Home";
import Studio from "./screens/Studio";
import Lab from "./screens/Lab";
import Perform from "./screens/Perform";
import PictureScreen from "./screens/Picture";
import Timeline from "./screens/Timeline";
import History from "./screens/History";
import { checkForUpdates, useUpdates } from "./updates";
import Settings from "./screens/Settings";
import Voices from "./screens/Voices";
import Presets from "./screens/Presets";
import AgentStudio from "./screens/AgentStudio";
import Models from "./screens/Models";
import Help from "./screens/Help";
import SfxStudio from "./screens/SfxStudio";
import Listen from "./screens/Listen";
import McpBridge from "./mcp/McpBridge";
import { heard } from "./listen";
import Write from "./screens/Write";

/** The splash belongs to opening the app. Changing the language reloads the window, which must not show it again; this mark lasts until the app is closed. */
const SPLASH_SEEN = "greenroom.splashSeen";
const splashSeen = () => { try { return sessionStorage.getItem(SPLASH_SEEN) === "1"; } catch { return false; } };

export default function App() {
  const [splash, setSplash] = useState<"show" | "fade" | "gone">(() => (splashSeen() ? "gone" : "show"));
  useEffect(() => {
    try { sessionStorage.setItem(SPLASH_SEEN, "1"); } catch { /* the splash simply shows again */ }
    const a = setTimeout(() => setSplash("fade"), 1400);
    const b = setTimeout(() => setSplash("gone"), 1900);
    return () => (clearTimeout(a), clearTimeout(b));
  }, []);
  return (
    <Provider>
      {splash !== "gone" && (
        <div className={splash === "fade" ? "splash out" : "splash"} onClick={() => setSplash("gone")} role="presentation">
          <img src="/splash.webp" alt={tr("Greenroom. Sound without limits.")} />
        </div>
      )}
      <Shell />
    </Provider>
  );
}

function Shell() {
  const { tab, go, project, closeProject, saving, undo, redo, canUndo, canRedo, engines, toast } = useApp();
  const upd = useUpdates();
  // Look once shortly after start (not at the instant of launch, so saved settings are loaded first). Quiet on failure.
  const updateCheck = useRef(engines.updateCheck);
  updateCheck.current = engines.updateCheck;
  useEffect(() => {
    if (!inApp()) return;
    const t = setTimeout(() => updateCheck.current !== false && void checkForUpdates(true), 4000);
    return () => clearTimeout(t);
  }, []);
  const saveNow = () => {
    if (!project) return;
    void api.projectSave(project).then(() => toast("Saved.")).catch((e: Error) => toast(e.message, true));
  };
  const backupNow = () => {
    if (!project) return;
    void api.backupNow(project.id).then((p) => toast(`Backup saved: ${p}`)).catch((e: Error) => toast(e.message, true));
  };
  const exitApp = () => {
    if (!inApp()) return toast("Exit works in the installed app. In a browser, just close the tab.");
    void import("@tauri-apps/plugin-process").then((m) => m.exit(0));
  };
  const editAction = (what: "cut" | "copy" | "paste" | "selectAll") => {
    if (what === "paste") {
      void navigator.clipboard.readText().then((t) => document.execCommand("insertText", false, t)).catch(() => toast("Press Ctrl+V to paste.", true));
      return;
    }
    document.execCommand(what);
  };
  const checkUpdates = () => {
    go("settings");
    void checkForUpdates(false);
  };
  const keys = useRef({ saveNow, backupNow, exitApp, closeProject, go });
  keys.current = { saveNow, backupNow, exitApp, closeProject, go };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const act = shortcutFor(e);
      if (!act) return;
      e.preventDefault();
      const c = keys.current;
      if (act === "new" || act === "open") c.go("home");
      else if (act === "save") c.saveNow();
      else if (act === "backup") c.backupNow();
      else if (act === "close") c.closeProject();
      else c.exitApp();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const Item = ({ id, label, icon, count, off }: { id: Tab; label: string; icon: React.ReactNode; count?: string; off?: boolean }) => (
    <button className={tab === id ? "nav on" : "nav"} onClick={() => go(id)} disabled={off} aria-current={tab === id ? "page" : undefined}>
      {icon}
      <span className="label">{tr(label)}</span>
      {count && <span className="count">{count}</span>}
    </button>
  );
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem("greenroom-rail") === "collapsed"; } catch { return false; } });
  const toggleRail = () => setCollapsed((c) => { const next = !c; try { localStorage.setItem("greenroom-rail", next ? "collapsed" : "open"); } catch { /* not saved */ } return next; });
  const takes = project ? project.lines.filter((l) => l.takes.length > 0).length : 0;
  const screens: Record<Tab, React.ReactNode> = { home: <Home />, write: <Write />, cast: <Cast />, perform: <Perform />, listen: <Listen />, timeline: <Timeline />, picture: <PictureScreen />, export: <Export />, studio: <Studio />, history: <History />, voices: <Voices />, review: <VoiceReview />, presets: <Presets />, agent: <AgentStudio />, models: <Models />, engines: <Engines />, sfx: <SfxStudio />, lab: <Lab />, settings: <Settings />, help: <Help /> };

  return (
    <div className={collapsed ? "shell rail-collapsed" : "shell"}>
      <McpBridge />
      <nav className="rail" aria-label={tr("Main")}>
        <div className="brand">
          <Mark size={34} />
          <span className="brand-name">{tr("Greenroom")}{" "}<em>{tr("Local")}</em></span>
          <button className="rail-toggle" onClick={toggleRail} aria-label={collapsed ? tr("Expand the sidebar") : tr("Collapse the sidebar")} aria-expanded={!collapsed} title={collapsed ? tr("Expand the sidebar") : tr("Collapse the sidebar")}>{collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}</button>
        </div>
        <Item id="home" label={tr("Projects")} icon={<HomeIcon size={18} />} />
        {project && (
          <>
            <h3>{project.name.slice(0, 22)}</h3>
            <Item id="write" label={tr("Script")} icon={<Script size={18} />} count={project.lines.length ? String(project.lines.length) : undefined} />
            <Item id="cast" label={tr("Cast")} icon={<CastIcon size={18} />} />
            <Item id="perform" label={tr("Perform")} icon={<Direct size={18} />} count={project.lines.length ? `${takes}/${project.lines.length}` : undefined} />
            <Item id="listen" label={tr("Listen")} icon={<Speaker size={18} />} count={project.lines.some((l) => l.takes.length > 0) ? `${project.lines.filter((l) => heard(l)).length}/${takes}` : undefined} />
            <Item id="timeline" label={tr("Timeline")} icon={<TimelineIcon size={18} />} />
            <Item id="picture" label={tr("Picture")} icon={<Eye size={18} />} count={project.picture ? "on" : undefined} />
            <Item id="export" label={tr("Export")} icon={<ExportIcon size={18} />} />
            <Item id="agent" label={tr("Agent Studio")} icon={<Sparkle size={18} />} />
            <Item id="studio" label={tr("Studio")} icon={<Shield size={18} />} />
            <Item id="history" label={tr("History")} icon={<Clock size={18} />} />
          </>
        )}
        <h3>{tr("Studio tools")}</h3>
        {!project && <>
          <Item id="cast" label={tr("Cast")} icon={<CastIcon size={18} />} />
          <Item id="perform" label={tr("Perform")} icon={<Direct size={18} />} />
          <Item id="timeline" label={tr("Timeline")} icon={<TimelineIcon size={18} />} />
        </>}
        <Item id="voices" label={tr("Voices")} icon={<VoicesIcon size={18} />} />
        <Item id="review" label={tr("Voice metadata")} icon={<Speaker size={18} />} />
        <Item id="presets" label={tr("Presets")} icon={<Sparkle size={18} />} />
        <Item id="models" label={tr("Model Center")} icon={<Cube size={18} />} />
        <Item id="engines" label={tr("Engines")} icon={<Chip size={18} />} />
        <Item id="sfx" label={tr("SFX Studio")} icon={<Sparkle size={18} />} />
        <Item id="lab" label={tr("Voice lab")} icon={<Speaker size={18} />} />
        <div className="rail-divider" role="separator" />
        <Item id="settings" label={tr("Settings")} icon={<Gear size={18} />} count={upd.phase === "available" ? "update" : undefined} />
        <Item id="help" label={tr("Help & guide")} icon={<Book size={18} />} />
        <div className="rail-foot">
          {project && (
            <>
              <div className="row undo-bar">
                <button className="sm" onClick={undo} disabled={!canUndo} title={tr("Undo (Ctrl+Z)")}>
                  {tr("Undo")}
                </button>
                <button className="sm" onClick={redo} disabled={!canRedo} title={tr("Redo (Ctrl+Shift+Z)")}>
                  {tr("Redo")}
                </button>
              </div>
              <div aria-live="polite">{saving === "saving" ? tr("Saving…") : saving === "saved" ? tr("Saved") : saving === "error" ? tr("Not saved") : ""}</div>
              <button className="sm ghost" onClick={closeProject}>
                {tr("Close project")}
              </button>
            </>
          )}
        </div>
      </nav>
      <div className="workspace"><div className="app-menu">
        <MenuBar menus={buildMenus({ hasProject: !!project, canUndo, canRedo, version: APP_VERSION, go, save: saveNow, backup: backupNow, close: closeProject, exit: exitApp, undo, redo, edit: editAction, checkUpdates, about: () => toast(`Greenroom Local ${APP_VERSION}. Direct lifelike AI voice performances.`) })} />
        <EngineChipButton />
        <AppearanceToggle />
      </div><main className="stage">{screens[tab]}</main></div>
    </div>
  );
}

function AppearanceToggle() {
  const [theme, setTheme] = useState(() => localStorage.getItem("greenroom-appearance") ?? "system");
  const apply = (next: string) => {
    setTheme(next);
    localStorage.setItem("greenroom-appearance", next);
    const resolved = next === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : next;
    document.documentElement.dataset.theme = resolved;
  };
  useEffect(() => apply(theme), []); // Restore the person's choice before navigating any screen.
  return <div className="appearance-toggle" role="group" aria-label={tr("Appearance")}><button className={theme === "light" ? "on" : ""} onClick={() => apply("light")}>{tr("Light")}</button><button className={theme === "dark" ? "on" : ""} onClick={() => apply("dark")}>{tr("Dark")}</button><button className={theme === "system" ? "on" : ""} onClick={() => apply("system")}>{tr("Auto")}</button></div>;
}

function EngineChipButton() {
  const { keys, library, go } = useApp();
  const [localReady, setLocalReady] = useState(false);
  useEffect(() => {
    void Promise.all([api.piperStatus().then((s) => s.installed).catch(() => false), api.chatterboxReady().catch(() => false), api.wazobiaVoices().then((v) => v.length > 0).catch(() => false)]).then((r) => setLocalReady(r.some(Boolean)));
  }, [library.length]);
  const chip = engineChip(keys, library, localReady);
  return <button className={"engine-chip " + chip.level} title={tr(chip.detail)} onClick={() => go("models")}><i aria-hidden="true" />{tr(chip.label)}</button>;
}
