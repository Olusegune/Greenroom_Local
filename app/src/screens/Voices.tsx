import { pluralS } from "../i18n";
import { t as tr } from "../i18n";
import { VoiceFace } from "../voiceMark";
import { documentedGender } from "../castcall";
import { pipergender } from "../avatarLibrary";
import { useCasting } from "../casting/useCasting";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, toUrl, type DesignPreview, type PiperVoice } from "../api";
import { useApp } from "../ctx";
import { ENGINES, ENGINE_ORDER, type Engine } from "../engines";
import { AvatarButton, VoiceLooks } from "./AvatarButton";
import { ageBand } from "../avatarLibrary";
import { inworldCache, inworldFor, kieFor, piperFor, voicekillerFor, type Found } from "../finder";
import { Flag } from "../flags";
import { Folder, Plus, Star, Trash } from "../icons";
import { ACCENTS, languageName, TILES, type Tile } from "../languages";
import { fromBase64 } from "../audio";
import type { Consent, ConsentBasis, LicenceUse, VoiceEntry } from "../types";
import { BASIS_LABEL, LICENCE_LABEL, rightsFor } from "../trust";
import { Note, PlayButton, Tabs, useBusy } from "../ui";
import { WaveMark } from "../cardArt";
import { favouritesFirst, voiceChipsChecked } from "../voiceMeta";
import AccentSheet from "./AccentSheet";
import CastingCall from "./CastingCall";
import { DESIGN_ACCENTS } from "../accents";
import { useSample, voiceLine } from "../useSample";
import { defaultEngine, designFailure, keepPreview, makePreviews, type DesignEngine } from "../voiceDesigner";
import DesignEnginePicker, { useQwenReady } from "./DesignEnginePicker";

type TabId = "mine" | "cast" | "find" | "design" | "clone" | "accents";
const now = () => new Date().toISOString();

export default function Voices() {
  const [tab, setTab] = useState<TabId>("mine");
  const [seed, setSeed] = useState<{ description: string; line: string; n: number } | undefined>();
  const add = useAdd();
  return (
    <section>
      <div>
        <h1>{tr("Voices")}</h1>
        <p className="lede">{tr("Your library of voices from every engine. Every character in any project picks from here.")}</p>
      </div>
      <Tabs<TabId> value={tab} onChange={setTab} items={[["mine", tr("My library")], ["cast", tr("Casting call")], ["find", tr("Find a voice")], ["design", tr("Design a voice")], ["clone", tr("Clone a voice")], ["accents", tr("Accent test")]]} />
      {tab === "mine" && <Mine goFind={() => setTab("find")} />}
      {tab === "find" && <Find />}
      {tab === "cast" && <CastingCall onDesign={(description, line) => { setSeed({ description, line, n: Date.now() }); setTab("design"); }} />}
      {tab === "design" && <Design seed={seed} />}
      {tab === "clone" && <Clone />}
      {tab === "accents" && <AccentSheet add={add} />}
    </section>
  );
}

function useAdd() {
  const { library, saveLibrary, toast } = useApp();
  return (v: Omit<VoiceEntry, "notes" | "createdAt"> & Partial<Pick<VoiceEntry, "notes">>) => {
    if (library.some((x) => x.id === v.id && x.provider === v.provider)) {
      toast(`${v.name} is already in your library.`);
      return;
    }
    saveLibrary((l) => (l.some((x) => x.id === v.id && x.provider === v.provider) ? l : [...l, { notes: "", createdAt: now(), ...v }]));
    toast(`${v.name} added to your library.`);
  };
}

/** "Fiona - chill, natural, real" becomes the name Fiona and the line "chill, natural, real". */
function shortName(name: string): string {
  const m = name.split(/\s+[-–—:|]\s+/)[0]?.trim();
  return m && m.length >= 2 ? m : name;
}
function tagline(v: VoiceEntry): string {
  const rest = v.name.split(/\s+[-–—:|]\s+/).slice(1).join(" · ").trim();
  return rest || v.notes.trim().slice(0, 90) || "No description yet";
}

function Mine({ goFind }: { goFind: () => void }) {
  const { library, saveLibrary, keys, toast, project, go } = useApp();
  const casting = useCasting();
  const sample = useSample();
  const add = useAdd();
  const [chatterboxReady, setChatterboxReady] = useState(false);
  useEffect(() => { void api.chatterboxReady().then(setChatterboxReady).catch(() => undefined); }, []);
  const { busy, run } = useBusy();
  const [sure, setSure] = useState("");
  const [only, setOnly] = useState<Engine | "all">("all");
  const [favs, setFavs] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("greenroom-favorite-library-voices") || "[]"); } catch { return []; } });
  const [onlyFavs, setOnlyFavs] = useState(false);
  const favKey = (v: VoiceEntry) => v.provider + ":" + v.id;
  const toggleFav = (v: VoiceEntry) => setFavs((cur) => { const k = favKey(v); const next = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]; try { localStorage.setItem("greenroom-favorite-library-voices", JSON.stringify(next)); } catch { /* not saved */ } return next; });
  const speakers = project ? project.characters.filter((c) => project.lines.some((l) => l.characterId === c.id)) : [];
  const usedBy = (v: VoiceEntry) => speakers.filter((c) => c.voiceId === v.id).map((c) => c.name);
  const useFor = (v: VoiceEntry, characterId: string) => {
    const c = speakers.find((x) => x.id === characterId);
    if (!c) return;
    void casting.assign(characterId, v);
  };

  const importAccount = () =>
    run(async () => {
      try {
        const mine = await api.voicesMine();
        let added = 0;
        saveLibrary((l) => {
          const fresh = mine.filter((m) => !l.some((x) => x.id === m.id && x.provider === "elevenlabs"));
          added = fresh.length;
          return [...l, ...fresh.map((m): VoiceEntry => ({ id: m.id, name: m.name, provider: "elevenlabs", source: "account", language: m.language, accent: m.accent, gender: m.gender, age: ageBand(m.age), notes: m.description, previewUrl: m.previewUrl ?? undefined, createdAt: now() }))];
        });
        toast(added ? `Added ${added} voices from your ElevenLabs account.` : "Nothing new in your ElevenLabs account.");
      } catch (e) {
        toast((e as Error).message, true);
      }
    });

  const patch = (id: string, provider: string, p: Partial<VoiceEntry>) => saveLibrary((l) => l.map((v) => (v.id === id && v.provider === provider ? { ...v, ...p } : v)));
  const remove = (v: VoiceEntry) => saveLibrary((l) => l.filter((x) => !(x.id === v.id && x.provider === v.provider)));
  const deleteRemote = async (v: VoiceEntry) => {
    try {
      await api.voiceDelete(v.id);
      remove(v);
      toast(`${v.name} deleted from ElevenLabs.`);
    } catch (e) {
      toast((e as Error).message, true);
    }
    setSure("");
  };
  // Favourites come first, then the rest in their saved order.
  const shown = favouritesFirst(library.filter((v) => (only === "all" || v.provider === only) && (!onlyFavs || favs.includes(favKey(v)))), (v) => favs.includes(favKey(v)));
  const present = ENGINE_ORDER.filter((e) => library.some((v) => v.provider === e));

  return (
    <>
      <div className="row wrap">
        {chatterboxReady && <button onClick={() => add({ id: "chatterbox-default", name: "Chatterbox", provider: "chatterbox", source: "library", language: "English", accent: "", gender: "", notes: "Default local voice. Plain English speech; acting and cloning controls are not connected." })}>{tr("Add Chatterbox voice")}</button>}
        <button className="primary" onClick={goFind}>
          <Plus size={16} />{" "}{tr("Find a voice")}
        </button>
        <button onClick={() => void importAccount()} disabled={busy || !keys.elevenlabs}>
          {busy ? tr("Importing…") : tr("Import from my ElevenLabs account")}
        </button>
        <span className="muted small">{library.length}{" "}{tr("voice")}{library.length === 1 ? "" : pluralS}</span>
        {favs.length > 0 && <button className="chip" aria-pressed={onlyFavs} onClick={() => setOnlyFavs(!onlyFavs)}><Star size={14} />{" "}{tr("Favorites")}</button>}
        {present.length > 1 && (
          <span className="chips" role="group" aria-label={tr("Show engine")}>
            <button className="chip" aria-pressed={only === "all"} onClick={() => setOnly("all")}>
              {tr("All")}
            </button>
            {present.map((e) => (
              <button key={e} className="chip" aria-pressed={only === e} onClick={() => setOnly(e)}>
                {tr(ENGINES[e].label)}
              </button>
            ))}
          </span>
        )}
      </div>
      {library.length > 0 && !(project && speakers.length > 0) && (
        <p className="muted small row wrap">
          {project ? tr("Write a script to give these voices to characters.") : tr("Open a project to give these voices to characters.")}
          <button className="sm" onClick={() => go(project ? "write" : "home")}>{project ? <>{tr("Write the script")}</> : <><Folder size={15} />{" "}{tr("Open a project")}</>}</button>
        </p>
      )}
      {library.length > 0 && (
        <div className="grid">
          {shown.map((v) => (
            <div key={v.provider + v.id} className={usedBy(v).length ? "card voice-card vc lit" : "card voice-card vc"}>
              <button type="button" className="vc-star" aria-pressed={favs.includes(favKey(v))} aria-label={`${favs.includes(favKey(v)) ? "Remove from" : "Add to"} favorites: ${shortName(v.name)}`} title={favs.includes(favKey(v)) ? tr("Remove from favorites") : tr("Add to favorites")} onClick={() => toggleFav(v)}>
                <Star size={18} />
              </button>
              <div className="vc-top">
                <span className="vc-face">
                  <AvatarButton voice={v} seed={v.id + v.name} size={72} />
                  <PlayButton round label={tr("Hear {n}", { n: shortName(v.name) })} get={() => sample(v)} />
                </span>
                <div className="vc-id">
                  <h2 title={v.name}>{shortName(v.name)}</h2>
                  <p className="vc-tag">{tagline(v)}</p>
                </div>
                <WaveMark seed={v.id + v.name} className="vc-wave" />
              </div>
              <p className="vc-meta">
                <span className="vc-engine">{tr(ENGINES[v.provider].label)}</span>
                <span className="vc-line">{voiceChipsChecked(v, voiceLine(v)).map((c, i) => <span key={c.kind + c.text} title={tr(c.title)}>{i > 0 ? " · " : ""}{c.text}</span>)}</span>
              </p>
              {usedBy(v).length > 0 && (
                <div className="vc-used">{usedBy(v).map((n) => <span key={n} className="badge ok">{tr("Voice of {n}", { n: n })}</span>)}</div>
              )}
              {project && speakers.length > 0 && (
                <select className="vc-use" aria-label={tr("Use {name} for a character", { name: v.name })} value="" onChange={(e) => e.target.value && useFor(v, e.target.value)}>
                  <option value="">{tr("Use this voice for…")}</option>
                  {speakers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.voiceId === v.id ? tr(" (already)") : ""}
                    </option>
                  ))}
                </select>
              )}
              <details className="vc-more">
                <summary>
                  {tr("More")}{" "}{rightsFor(v, []).level !== "clear" && <span className="badge warn" title={tr("Rights to review")}>{tr("Review rights")}</span>}
                </summary>
                <div className="stack">
                  <input type="text" aria-label={tr("Notes for {name}", { name: v.name })} placeholder={tr("Notes, for example: good for Ada's older sister")} value={v.notes} onChange={(e) => patch(v.id, v.provider, { notes: e.target.value })} />
                  <VoiceLooks v={v} onChange={(p) => patch(v.id, v.provider, p)} />
                  <RightsEditor v={v} onChange={(p) => patch(v.id, v.provider, p)} />
                  <div className="row wrap">
                    <span className="spacer" />
                    {sure === v.provider + v.id ? (
                      <>
                        <button className="sm danger" onClick={() => void deleteRemote(v)}>
                          {tr("Really delete")}
                        </button>
                        <button className="sm ghost" onClick={() => setSure("")}>
                          {tr("Keep")}
                        </button>
                      </>
                    ) : (
                      <>
                        {v.provider === "elevenlabs" && (v.source === "designed" || v.source === "cloned") && (
                          <button className="sm ghost" onClick={() => setSure(v.provider + v.id)} title={tr("Also deletes it from your ElevenLabs account")}>
                            {tr("Delete from ElevenLabs")}
                          </button>
                        )}
                        <button className="sm ghost" aria-label={tr("Remove {name} from the library", { name: v.name })} onClick={() => remove(v)}>
                          <Trash size={15} />{" "}{tr("Remove from library")}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </details>
            </div>
          ))}
        </div>
      )}
      <LocalVoiceShelf />
    </>
  );
}

/** Browse real Piper catalogue entries without creating fake or unusable saved voices. */
function LocalVoiceShelf() {
  const { confirmSpend, toast, library, project, edit, go } = useApp();
  const add = useAdd();
  const sample = useSample();
  const [voices, setVoices] = useState<PiperVoice[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [favorites, setFavorites] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("greenroom-local-favorite-voices") || "[]"); } catch { return []; } });
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [playing, setPlaying] = useState("");
  const [selected, setSelected] = useState("");
  const player = useRef<HTMLAudioElement | null>(null);
  const audioUrl = useRef("");
  useEffect(() => () => { player.current?.pause(); if (audioUrl.current) URL.revokeObjectURL(audioUrl.current); }, []);
  const favorite = (key: string) => setFavorites((current) => { const next = current.includes(key) ? current.filter((id) => id !== key) : [...current, key]; localStorage.setItem("greenroom-local-favorite-voices", JSON.stringify(next)); return next; });
  const play = async (v: PiperVoice) => {
    if (playing === v.key) { player.current?.pause(); setPlaying(""); return; }
    if (selected === v.key && player.current && !player.current.ended) { try { await player.current.play(); setPlaying(v.key); } catch { toast("Could not play this voice.", true); } return; }
    const voice = library.find((x) => x.provider === "piper" && x.id === v.key);
    player.current?.pause();
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
    setBusy(v.key);
    try { const url = voice ? await sample(voice) : toUrl(await api.piperPreview(v.key)); audioUrl.current = url; const audio = new Audio(url); player.current = audio; setSelected(v.key); audio.onended = () => setPlaying(""); audio.onerror = () => { setPlaying(""); toast("Could not play this voice.", true); }; await audio.play(); setPlaying(v.key); }
    catch (e) { setPlaying(""); if (!voice) toast((e as Error).message, true); }
    finally { setBusy(""); }
  };
  useEffect(() => {
    let active = true;
    api.piperCatalog().then((items) => { if (active) setVoices(items); }).catch((e: Error) => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const shown = voices.filter((v) => (!onlyFavorites || favorites.includes(v.key)) && `${v.name} ${v.language} ${v.country} ${v.code}`.toLowerCase().includes(query.toLowerCase().trim())).slice(0, 24);
  const download = async (v: PiperVoice) => {
    const ok = await confirmSpend({ title: tr("Download {name}?", { name: v.name }), lines: [`Voice download: approximately ${v.sizeMb} MB`, "If needed, Greenroom will also download the Piper speech engine.", "The voice runs on this computer after setup. Review its model licence before commercial use."], download: true });
    if (!ok) return;
    setBusy(v.key);
    try {
      const status = await api.piperStatus();
      if (!status.installed) await api.piperInstall();
      if (!status.voices.includes(v.key)) await api.piperInstallVoice(v.key);
      add({ id: v.key, name: v.name, provider: "piper", source: "library", language: v.language, accent: v.country, gender: documentedGender(v.key) });
    } catch (e) { toast((e as Error).message, true); }
    finally { setBusy(""); }
  };
  return <div className="local-shelf">
    <div className="shelf-heading"><div><span className="eyebrow">{tr("THE LOCAL COLLECTION")}</span><h2>{tr("Explore voices")}</h2><p className="muted">{tr("Preview a voice, save it to favorites, then add it for local use. The pictures are only a default look and say nothing about the voice.")}</p></div><div className="row wrap"><button aria-pressed={onlyFavorites} onClick={() => setOnlyFavorites(!onlyFavorites)}>{onlyFavorites ? tr("★ Favorites") : tr("☆ Favorites")}</button><input type="search" aria-label={tr("Search local voices")} placeholder={tr("Search language, region or name")} value={query} onChange={(e) => setQuery(e.target.value)} /></div></div>
    {loading && <p className="muted">{tr("Loading local voice catalogue…")}</p>}
    {error && <Note>{tr("Could not load the voice catalogue: {error}. Check your connection or try Find a voice.", { error: error })}</Note>}
    {!loading && !error && shown.length === 0 && <p className="muted">{tr("No voices match your search.")}</p>}
    <div className="shelf-grid">{shown.map((v) => <article className={selected === v.key ? "shelf-voice selected" : "shelf-voice"} key={v.key}>
      <VoiceFace voice={{ id: v.key, provider: "piper", gender: pipergender(v.key) === "f" ? "female" : pipergender(v.key) === "m" ? "male" : "", accent: v.country, language: v.language }} size={54} />
      <div className="shelf-info"><strong>{v.name}</strong><span>{v.language} · {v.country}</span><small>{tr("{quality} quality · {sizeMb} MB", { quality: v.quality, sizeMb: v.sizeMb })}</small>{project && library.some((x) => x.provider === "piper" && x.id === v.key) && <select aria-label={tr("Select character for {name}", { name: v.name })} value="" onChange={(e) => { const id = e.target.value; if (id) { edit((p) => ({ ...p, characters: p.characters.map((c) => c.id === id ? { ...c, voiceId: v.key } : c) })); toast(`${v.name} assigned.`); } }}><option value="">{tr("Assign to character…")}</option>{project.characters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}</div>
      <div className="shelf-actions"><div className="shelf-mini-actions"><button className="shelf-icon" aria-label={`${favorites.includes(v.key) ? "Remove from" : "Add to"} favorites: ${v.name}`} title={favorites.includes(v.key) ? tr("Remove from favorites") : tr("Add to favorites")} aria-pressed={favorites.includes(v.key)} onClick={() => favorite(v.key)}>{favorites.includes(v.key) ? "★" : "☆"}</button><button className="shelf-icon play" disabled={!!busy} aria-label={`${playing === v.key ? "Pause" : "Play"} ${v.name}`} title={tr("Play voice sample")} onClick={() => void play(v)}>{playing === v.key ? "Ⅱ" : "▶"}</button></div>{library.some((x) => x.provider === "piper" && x.id === v.key) ? !project && <button className="sm shelf-add" onClick={() => go("home")}>{tr("Use voice")}</button> : <button className="sm shelf-add" disabled={!!busy} onClick={() => void download(v)}>{busy === v.key ? tr("Adding…") : tr("Add voice")}</button>}</div>
    </article>)}</div>
    {voices.length > 24 && <p className="muted small">{tr("Showing up to 24 matches. Search for a language or region to explore more.")}</p>}
  </div>;
}

// ---- Find a voice -------------------------------------------------------------------------------------------------

type Slot = { state: "idle" | "loading" | "done" | "error"; items: Found[]; error?: string; more?: boolean; page?: number };
const idle: Slot = { state: "idle", items: [] };

let vkCache: { name: string; language: string }[] | null = null;
let piperCache: PiperVoice[] | null = null;

function Find() {
  const { keys, toast, library, confirmSpend } = useApp();
  const add = useAdd();
  const [tile, setTile] = useState<Tile | null>(null);
  const [changing, setChanging] = useState(false);
  const [filter, setFilter] = useState("");
  const [gender, setGender] = useState("");
  const [accent, setAccent] = useState("");
  const [text, setText] = useState("");
  const [on, setOn] = useState<Record<Engine, boolean>>({ elevenlabs: true, inworld: true, voicekiller: true, kie: true, piper: true, kokoro: false, qwen: false, wazobia: false, chatterbox: false, local: false });
  const [slots, setSlots] = useState<Partial<Record<Engine, Slot>>>({});
  const [busyKey, setBusyKey] = useState("");
  const [expanded, setExpanded] = useState<Partial<Record<Engine, boolean>>>({});
  const token = useRef(0);

  const ready: Record<Engine, boolean> = { elevenlabs: keys.elevenlabs, inworld: keys.inworld, voicekiller: keys.voicekiller, kie: keys.kie, piper: true, kokoro: false, qwen: false, wazobia: false, chatterbox: false, local: false };
  const set = (e: Engine, s: Slot) => setSlots((all) => ({ ...all, [e]: s }));

  const tiles = useMemo(() => TILES.filter((t) => t.name.toLowerCase().includes(filter.trim().toLowerCase())), [filter]);

  // Fetch from every ticked engine whenever the language or filters change.
  useEffect(() => {
    const my = ++token.current;
    const ok = (e: Engine) => on[e] && ready[e];
    const guard = (f: () => void) => token.current === my && f();
    const timer = setTimeout(() => {
      if (ok("elevenlabs")) {
        set("elevenlabs", { state: "loading", items: [] });
        api
          .voicesShared(text, tile?.lang ?? "", accent || tile?.accent || "", gender, 0)
          .then((r) => guard(() => set("elevenlabs", { state: "done", items: r.voices.map((v) => ({ engine: "elevenlabs" as const, id: v.id, name: v.name, language: v.language, accent: v.accent, gender: v.gender, description: v.description, previewUrl: v.previewUrl, owner: v.owner })), more: r.more, page: 0 })))
          .catch((e: Error) => guard(() => set("elevenlabs", { state: "error", items: [], error: e.message })));
      } else set("elevenlabs", idle);

      const needLang = (e: Engine, load: () => Promise<Found[]>) => {
        if (!ok(e)) return set(e, idle);
        if (!tile) return set(e, { state: "idle", items: [] });
        set(e, { state: "loading", items: [] });
        load()
          .then((items) => guard(() => set(e, { state: "done", items: items.filter((i) => (!gender || !i.gender || i.gender === gender) && (!text || i.name.toLowerCase().includes(text.toLowerCase()) || i.description.toLowerCase().includes(text.toLowerCase()))) })))
          .catch((err: Error) => guard(() => set(e, { state: "error", items: [], error: err.message })));
      };
      needLang("voicekiller", async () => voicekillerFor(tile!, (vkCache ??= await api.voicesVoiceKiller())));
      // Inworld lists its whole account at once, so it does not wait for a language to be chosen
      if (ok("inworld")) {
        set("inworld", { state: "loading", items: [] });
        void (async () => inworldFor(tile, (inworldCache.list ??= (await api.voicesInworld()).voices)))()
          .then((items) => guard(() => set("inworld", { state: "done", items: items.filter((i) => (!gender || !i.gender || i.gender === gender) && (!text || i.name.toLowerCase().includes(text.toLowerCase()) || i.description.toLowerCase().includes(text.toLowerCase()))) })))
          .catch((err: Error) => guard(() => set("inworld", { state: "error", items: [], error: err.message })));
      } else set("inworld", idle);
      needLang("kie", async () => kieFor(tile!));
      needLang("piper", async () => piperFor(tile!, (piperCache ??= await api.piperCatalog())));
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tile, gender, accent, text, on, keys.elevenlabs, keys.voicekiller, keys.kie, keys.inworld]);

  const more = async (e: "elevenlabs") => {
    const s = slots[e];
    if (!s) return;
    try {
      const r = await api.voicesShared(text, tile?.lang ?? "", accent || tile?.accent || "", gender, (s.page ?? 0) + 1);
      set(e, { ...s, items: [...s.items, ...r.voices.map((v) => ({ engine: "elevenlabs" as const, id: v.id, name: v.name, language: v.language, accent: v.accent, gender: v.gender, description: v.description, previewUrl: v.previewUrl, owner: v.owner }))], more: r.more, page: (s.page ?? 0) + 1 });
    } catch (err) {
      toast((err as Error).message, true);
    }
  };

  const toEntry = (f: Found, id = f.id): Omit<VoiceEntry, "notes" | "createdAt"> => ({ id, name: f.name, provider: f.engine, source: f.kind === "cloned" ? "cloned" : f.kind === "designed" ? "designed" : "library", language: f.language, accent: f.accent, gender: f.gender });
  const asVoice = (f: Found): VoiceEntry => ({ ...toEntry(f), notes: "", createdAt: "", previewUrl: f.previewUrl ?? undefined });
  const sample = useSample();

  const take = async (f: Found) => {
    const key = f.engine + f.id;
    setBusyKey(key);
    try {
      if (f.engine === "elevenlabs") {
        if (!f.owner) throw new Error("This voice cannot be added from here.");
        add(toEntry(f, await api.voiceAddShared(f.owner, f.id, f.name)));
      } else if (f.engine === "piper") {
        const have = (await api.piperStatus()).voices.includes(f.id);
        if (!have) {
          const ok = await confirmSpend({ title: tr("Download this voice?"), lines: [`${f.sizeMb} MB from the public Piper voice catalogue`, "The first time, the Piper program (22 MB) is downloaded too", "Then it works offline and is free to use"], download: true });
          if (!ok) return;
          const st = await api.piperStatus();
          if (!st.installed) await api.piperInstall();
          await api.piperInstallVoice(f.id);
        }
        add(toEntry(f));
      } else add(toEntry(f));
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusyKey("");
    }
  };

  const inLib = (f: Found) => library.some((x) => x.id === f.id && x.provider === f.engine);
  const hear = (f: Found) => () => (f.engine === "piper" ? Promise.reject(new Error("Add this voice first to hear it.")) : sample(asVoice(f)));

  const engineList = ENGINE_ORDER.filter((e) => e !== "local" && e !== "chatterbox" && e !== "kokoro" && e !== "qwen" && e !== "wazobia");
  return (
    <>
      <p className="muted">{tr("Pick a language to see voices for it from every engine you have set up. No need to know a voice by name.")}</p>

      <div className="card stack">
        <div className="row wrap">
          <span className="muted small">{tr("Show voices from")}</span>
          <span className="chips" role="group" aria-label={tr("Engines")}>
            {engineList.map((e) => (
              <button key={e} className="chip" aria-pressed={on[e] && ready[e]} disabled={!ready[e]} title={ready[e] ? "" : tr("Add its key in Settings first")} onClick={() => setOn({ ...on, [e]: !on[e] })}>
                {tr(ENGINES[e].label)}
              </button>
            ))}
          </span>
        </div>
        <div className="row wrap">
          <input type="search" aria-label={tr("Find a language")} placeholder={tr("Find a language, for example Yoruba")} value={filter} onChange={(e) => setFilter(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
          <select aria-label={tr("Gender")} value={gender} onChange={(e) => setGender(e.target.value)}>
            <option value="">{tr("Any gender")}</option>
            <option value="female">{tr("Female")}</option>
            <option value="male">{tr("Male")}</option>
          </select>
          <select aria-label={tr("Accent")} value={accent} onChange={(e) => setAccent(e.target.value)}>
            <option value="">{tr("Any accent")}</option>
            {ACCENTS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <input type="search" aria-label={tr("Describe or name a voice (optional)")} placeholder={tr("Describe it (optional): warm, deep…")} value={text} onChange={(e) => setText(e.target.value)} />
        </div>
      </div>

      {tile && !changing && (
        <div className="row wrap lang-bar">
          <span className="row">
            <Flag cc={tile.cc} />
            <strong>{tile.name}</strong>
          </span>
          <button className="sm" onClick={() => setChanging(true)}>
            {tr("Change language")}
          </button>
          <button className="sm ghost" onClick={() => setTile(null)}>
            {tr("Show popular instead")}
          </button>
        </div>
      )}
      <div className="tiles" role="group" aria-label={tr("Languages")} hidden={!!tile && !changing}>
        <button className="tile" aria-pressed={tile === null} onClick={() => (setTile(null), setChanging(false))}>
          <span className="flag-ph" style={{ width: 22, height: 16 }} aria-hidden="true" />
          {tr("Popular")}
        </button>
        {tiles.map((t) => (
          <button key={t.id} className="tile" aria-pressed={tile?.id === t.id} onClick={() => (setTile(t), setChanging(false))}>
            <Flag cc={t.cc} />
            {t.name}
          </button>
        ))}
        {tiles.length === 0 && <span className="muted">{tr("No language matches that.")}</span>}
      </div>

      <h3>{tile ? tr("Voices for {name}", { name: tile.name }) : tr("Popular voices on ElevenLabs")}</h3>
      {!tile && <p className="muted small">{keys.inworld ? tr("Your Inworld voices are listed below. ") : ""}{tr("Choose a language above to also see VoiceKiller, Kie and offline Piper voices.")}</p>}
      {tile?.mixed && <Note>{tr("{name} has no language of its own. Write the lines the way they are spoken and pick a voice with a matching accent. Piper and Kie are not offered for it.", { name: tile.name })}</Note>}

      {engineList.map((e) => {
        const s = slots[e];
        if (!on[e] || !ready[e] || !s || s.state === "idle") return null;
        return (
          <div key={e} className="stack">
            <div className="row">
              <h2>{tr(ENGINES[e].label)}</h2>
              {ENGINES[e].local && <span className="badge ok">{tr("Offline, free")}</span>}
              {s.state === "done" && <span className="muted small">{s.items.length}{s.more ? "+" : ""}{" "}{tr("voices")}</span>}
            </div>
            {s.state === "loading" && <p className="muted">{tr("Looking…")}</p>}
            {s.state === "error" && <Note kind="err">{s.error}</Note>}
            {s.state === "done" && s.items.length === 0 && <p className="muted">{tr("No voices matched here. Try fewer filters.")}</p>}
            <div className="grid">
              {s.items.slice(0, expanded[e] ? s.items.length : 24).map((f) => (
                <div key={f.engine + f.id} className="card voice-card vc">
                  <div className="vc-top">
                    <span className="vc-face">
                      <VoiceFace voice={{ id: f.id + f.name, provider: f.engine, gender: f.gender, accent: f.accent, language: f.language, notes: f.description }} size={72} />
                      {f.engine !== "piper" && <PlayButton round label={tr("Hear {n}", { n: shortName(f.name) })} get={hear(f)} disabled={!f.previewUrl && f.engine === "elevenlabs"} />}
                    </span>
                    <div className="vc-id">
                      <h2 title={f.name}>{shortName(f.name)}</h2>
                      <p className="vc-tag">{f.name.split(/\s+[-–—:|]\s+/).slice(1).join(" · ").trim() || f.description || tr("No description")}</p>
                    </div>
                  </div>
                  <div className="vc-chips">
                    <span className="badge">{[languageName(f.language.split(/[-_]/)[0] ?? f.language), f.accent, f.gender].filter(Boolean).join(" · ") || f.language}</span>
                    {f.sizeMb ? <span className="badge">{tr("{sizeMb} MB", { sizeMb: f.sizeMb })}</span> : null}
                    {f.engine === "piper" && <span className="badge">{tr("Hear it after adding")}</span>}
                  </div>
                  <div className="row">
                    <span className="spacer" />
                    <button className="sm primary" disabled={inLib(f) || busyKey === f.engine + f.id} onClick={() => void take(f)}>
                      {inLib(f) ? tr("In library") : busyKey === f.engine + f.id ? tr("Adding…") : (<><Plus size={14} /> {f.engine === "piper" ? tr("Download") : tr("Add")}</>)}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {s.items.length > 24 && !expanded[e] && (
              <div>
                <button onClick={() => setExpanded({ ...expanded, [e]: true })}>{tr("Show all {n}", { n: s.items.length })}</button>
              </div>
            )}
            {e === "elevenlabs" && s.more && (
              <div>
                <button onClick={() => void more("elevenlabs")}>{tr("Show more")}</button>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

// ---- Design and clone ---------------------------------------------------------------------------------------------

const EXAMPLES = [
  "An older Nigerian man, warm and gravelly, speaking slowly with quiet authority",
  "A young Lagos woman, bright and quick, with a teasing laugh in her voice",
  "A gentle Korean grandmother, soft and a little shaky, kind",
  "A tired British detective, dry and low, weary after a long night",
];

function Design({ seed }: { seed?: { description: string; line: string; n: number } }) {
  const { confirmSpend, keys, priceLines, addLedger } = useApp();
  const add = useAdd();
  const { busy, run } = useBusy();
  const [desc, setDesc] = useState("");
  const [sample, setSample] = useState("");
  const [accent, setAccent] = useState("");
  useEffect(() => { if (seed) { setDesc(seed.description.slice(0, 1000)); setSample(seed.line); } }, [seed]);
  const [previews, setPreviews] = useState<{ p: DesignPreview; url: string; name: string; engine: DesignEngine }[]>([]);
  const qwenReady = useQwenReady();
  const [engine, setEngine] = useState<DesignEngine>(() => defaultEngine(keys.elevenlabs));
  const [problem, setProblem] = useState<{ text: string; offerLocal: boolean } | null>(null);
  const available = engine === "qwen" ? qwenReady === true : keys.elevenlabs;
  const [vault, setVault] = useState<{ id: string; name: string; description: string; audioB64: string; createdAt: string }[]>(() => {
    try { return JSON.parse(localStorage.getItem("greenroom-designed-voice-vault") ?? "[]"); } catch { return []; }
  });
  const persistVault = (next: typeof vault) => { setVault(next); localStorage.setItem("greenroom-designed-voice-vault", JSON.stringify(next.slice(-24))); };
  const ok = desc.trim().length >= 20;
  const pick = (label: string) => {
    const old = DESIGN_ACCENTS.find((a) => a.label === accent);
    const next = DESIGN_ACCENTS.find((a) => a.label === label);
    let d = desc;
    if (old) d = d.split(old.phrase).join("").replace(/[,.\s]+$/, "").replace(/\s+,/g, ",").trim();
    if (next) d = `${d.replace(/[.\s]+$/, "")}${d.trim() ? ", " : ""}${next.phrase}.`.trim();
    setAccent(label);
    setDesc(d.slice(0, 1000));
  };

  const make = async () => {
    setProblem(null);
    if (engine === "elevenlabs") {
      const price = priceLines([{ kind: "design", count: 3 }]);
      const go = await confirmSpend({ title: tr("Design a voice?"), lines: ["Makes up to 3 preview voices from your description", "Uses ElevenLabs credits for each preview. Saving a voice to your account needs a plan that allows it.", ...price.lines], warn: price.warn });
      if (!go) return;
    }
    await run(async () => {
      try {
        const out = await makePreviews(engine, desc, sample);
        if (engine === "elevenlabs") addLedger({ kind: "design", engine: "ElevenLabs voice design", chars: desc.length, items: [{ kind: "design", count: out.length }] });
        const made = out.map(({ p, mime }, i) => ({ p, url: URL.createObjectURL(new Blob([fromBase64(p.audioB64) as BlobPart], { type: mime })), name: `Designed voice ${i + 1}`, engine }));
        setPreviews(made);
        if (engine === "elevenlabs") persistVault([...vault, ...made.map((x) => ({ id: x.p.generatedVoiceId, name: x.name, description: desc, audioB64: x.p.audioB64, createdAt: new Date().toISOString() }))]);
      } catch (e) {
        setProblem(designFailure(engine, (e as Error).message, "make"));
      }
    });
  };
  const save = async (i: number) => {
    const it = previews[i]!;
    setProblem(null);
    try {
      const entry = await keepPreview(it.engine, it.p.generatedVoiceId, it.name, desc, accent);
      add(entry);
    } catch (e) {
      setProblem(designFailure(it.engine, (e as Error).message, "keep"));
    }
  };

  return (
    <>
      <p className="muted">{tr("Describe the voice you imagine, including age, accent, tone and pace. You get three previews to choose from. Keeping one in your account may need a paid ElevenLabs plan; if it does, the app will say so.")}</p>
      <DesignEnginePicker engine={engine} onChange={(e) => { setEngine(e); setProblem(null); }} qwenReady={qwenReady} />
      {problem && (
        <Note kind="err">
          {problem.text}
          <span className="row wrap" style={{ marginTop: 8 }}>
            {problem.offerLocal && engine === "elevenlabs" && <button className="sm primary" onClick={() => { setEngine("qwen"); setProblem(null); }}>{tr("Design it on this PC instead")}</button>}
            <button className="sm ghost" onClick={() => setProblem(null)}>{tr("Dismiss")}</button>
          </span>
        </Note>
      )}
      <div className="card stack">
        <label className="field">
          {tr("Describe the voice (20 to 1000 characters)")}
          <textarea rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={EXAMPLES[0]} />
        </label>
        <label className="field">
          {tr("Accent (adds a sentence to the description, which you can edit)")}
          <select value={accent} onChange={(e) => pick(e.target.value)}>
            <option value="">{tr("No particular accent")}</option>
            {DESIGN_ACCENTS.map((a) => (
              <option key={a.label} value={a.label}>
                {tr(a.label)}
              </option>
            ))}
          </select>
        </label>
        {accent && <p className="muted small">{tr("Whether the voice really sounds {accent} is not guaranteed: listen to all three previews before saving. For an exact accent, a cloned voice from a real speaker who gave permission is usually closer.", { accent: accent })}</p>}
        <div className="chips" aria-label={tr("Examples")}>
          {EXAMPLES.map((e) => (
            <button key={e} className="chip" aria-pressed={desc === e} onClick={() => setDesc(e)}>
              {e.slice(0, 38)}…
            </button>
          ))}
        </div>
        <label className="field">
          {tr("What it should say (optional, 100 to 1000 characters; leave empty for an automatic line)")}
          <textarea rows={2} value={sample} onChange={(e) => setSample(e.target.value)} />
        </label>
        <div className="row">
          <button className="primary" disabled={!ok || busy || !available} onClick={() => void make()}>
            {busy ? tr("Designing…") : tr("Make 3 previews")}
          </button>
          {!ok && desc.length > 0 && <span className="muted small">{tr("A little more detail, please.")}</span>}
        </div>
      </div>
      {previews.map((it, i) => (
        <div key={it.p.generatedVoiceId} className="card row wrap lit">
          <audio controls src={it.url} />
          <input type="text" aria-label={tr("Name for preview {n}", { n: i + 1 })} value={it.name} onChange={(e) => setPreviews(previews.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} style={{ flex: 1, minWidth: 160 }} />
          <button className="primary" onClick={() => void save(i)}>
            {tr("Save this voice")}
          </button>
        </div>
      ))}
      {vault.length > 0 && <div className="card stack"><h2>{tr("Local Design Vault")}</h2><p className="muted small">{tr("Every generated preview is kept on this computer, even when ElevenLabs refuses to save it. These are audition records; they do not create an ElevenLabs voice slot.")}</p>{vault.slice().reverse().map((v) => <div className="row wrap" key={v.id}><audio controls src={`data:audio/mpeg;base64,${v.audioB64}`} /><span style={{ flex: 1 }}><strong>{v.name}</strong><br /><span className="muted small">{v.description.slice(0, 120)}</span></span><button className="sm" onClick={() => persistVault(vault.filter((x) => x.id !== v.id))}>{tr("Remove")}</button></div>)}</div>}
    </>
  );
}

function Clone() {
  const { keys, toast, confirmSpend } = useApp();
  const add = useAdd();
  const sample = useSample();
  const { busy, run } = useBusy();
  const [via, setVia] = useState<"elevenlabs" | "inworld">("elevenlabs");
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [perm, setPerm] = useState(false);
  const [who, setWho] = useState("");
  const [basis, setBasis] = useState<ConsentBasis | "">("");
  const [ref, setRef] = useState("");
  const [lang, setLang] = useState("");
  const [words, setWords] = useState("");
  const [about, setAbout] = useState("");
  const [denoise, setDenoise] = useState(false);
  const [made, setMade] = useState<VoiceEntry | null>(null);
  const [heard, setHeard] = useState("");
  const isIw = via === "inworld";
  const tooBig = !!file && isIw && file.size > 12 << 20;
  const wrongType = !!file && isIw && !/\.(wav|mp3)$/i.test(file.name);
  const ready = name.trim() && file && perm && who.trim() && basis && keys[via] && !tooBig && !wrongType;

  const go = () =>
    run(async () => {
      if (!file) return;
      try {
        const consent = { speaker: who.trim(), basis: basis as ConsentBasis, reference: ref.trim(), date: new Date().toISOString().slice(0, 10) };
        const buf = new Uint8Array(await file.arrayBuffer());
        let s = "";
        for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        if (isIw) {
          const ok = await confirmSpend({ title: tr("Clone this voice with Inworld?"), lines: [`Sends "${file.name}" (${(file.size / 1048576).toFixed(1)} MB) to Inworld to create the voice "${name.trim()}"`, `Voice of: ${who.trim()}`, "Greenroom does not know what Inworld charges for cloning. Check your Inworld account.", "Instant cloning uses about the first 30 seconds of the recording."] });
          if (!ok) return;
          const r = await api.inworldClone({ name: name.trim(), language: lang.trim() || undefined, description: about.trim(), audioB64: btoa(s), transcription: words.trim() || undefined, removeNoise: denoise, permission: perm, speaker: who.trim() });
          const entry: VoiceEntry = { id: r.voice.voiceId, name: name.trim(), provider: "inworld", source: "cloned", language: r.voice.language || lang.trim(), accent: "", gender: r.voice.gender.toLowerCase(), notes: `Cloned with Inworld. ${about.trim()}`.trim(), createdAt: new Date().toISOString(), consent };
          add(entry);
          inworldCache.list = null;
          setMade(entry);
          if (r.warnings.length) toast(`Inworld noted: ${r.warnings.join("; ")}`);
        } else {
          const id = await api.voiceClone(name.trim(), file.name, file.type || "audio/mpeg", btoa(s), perm);
          add({ id, name: name.trim(), provider: "elevenlabs", source: "cloned", language: "", accent: "", gender: "", notes: "Cloned in Greenroom", consent });
        }
        setName("");
        setFile(null);
        setPerm(false);
        setWho("");
        setBasis("");
        setRef("");
        setWords("");
        setAbout("");
      } catch (e) {
        toast((e as Error).message, true);
      }
    });

  const hear = async () => {
    if (!made) return;
    try {
      setHeard(await sample(made));
    } catch {
      /* the message was already shown */
    }
  };

  return (
    <>
      <p className="muted">{tr("Make a voice from a recording. A clean minute or more of one person speaking, with no music or other voices, works best.")}</p>
      <div className="card stack">
        <div className="row wrap" role="group" aria-label={tr("Clone with")}>
          <span className="muted small">{tr("Clone with")}</span>
          <span className="chips">
            {(["elevenlabs", "inworld"] as const).map((e) => (
              <button key={e} className="chip" aria-pressed={via === e} onClick={() => setVia(e)}>
                {tr(ENGINES[e].label)}
              </button>
            ))}
          </span>
        </div>
        {!keys[via] && <Note>{tr("Add your")}{" "}{tr(ENGINES[via].label)}{" "}{tr("key in Settings first.")}</Note>}
        <label className="field">
          {tr("Name for this voice")}
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={tr("For example: Mum")} />
        </label>
        <label className="field">
          {isIw ? tr("Recording (WAV or MP3, up to 12 MB; about 10 to 30 seconds is enough)") : tr("Recording (WAV, MP3, M4A, up to 30 MB)")}
          <input type="file" accept={isIw ? ".wav,.mp3,audio/wav,audio/mpeg" : "audio/*"} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        {tooBig && <p className="warn small">{tr("Inworld takes recordings up to 12 MB.")}</p>}
        {wrongType && <p className="warn small">{tr("Inworld cloning takes a WAV or MP3 recording.")}</p>}
        {isIw && (
          <>
            <div className="row wrap">
              <label className="field" style={{ flex: 1, minWidth: 160 }}>
                {tr("Language (optional)")}
                <input type="text" value={lang} onChange={(e) => setLang(e.target.value)} placeholder={tr("en-US, or leave blank to detect")} />
              </label>
              <label className="field" style={{ flex: 2, minWidth: 220 }}>
                {tr("Short description (optional)")}
                <input type="text" value={about} onChange={(e) => setAbout(e.target.value)} placeholder={tr("Warm, a little husky")} />
              </label>
            </div>
            <label className="field">
              {tr("What is said in the recording (optional; Inworld writes it if left blank)")}
              <input type="text" value={words} onChange={(e) => setWords(e.target.value)} />
            </label>
            <label className="row">
              <input type="checkbox" checked={denoise} onChange={(e) => setDenoise(e.target.checked)} />
              <span>{tr("Remove background noise from the recording")}</span>
            </label>
          </>
        )}
        <div className="card stack" style={{ background: "var(--surface-1)" }}>
          <h3>{tr("Consent record")}</h3>
          <p className="muted small">{tr("Kept with the voice and written into your production report. Studios and platforms ask for this.")}</p>
          <div className="row wrap">
            <label className="field" style={{ flex: 1, minWidth: 180 }}>
              {tr("Whose voice is it?")}
              <input type="text" value={who} onChange={(e) => setWho(e.target.value)} placeholder={tr("Full name of the speaker")} />
            </label>
            <label className="field" style={{ flex: 1, minWidth: 220 }}>
              {tr("On what basis?")}
              <select value={basis} onChange={(e) => setBasis(e.target.value as ConsentBasis)}>
                <option value="">{tr("Choose…")}</option>
                {(["self", "permission", "licence", "other"] as ConsentBasis[]).map((b) => (
                  <option key={b} value={b}>
                    {tr(BASIS_LABEL[b])}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="field">
            {tr("Reference (optional): a contract, release or email")}
            <input type="text" value={ref} onChange={(e) => setRef(e.target.value)} placeholder={tr("Voice release signed 12 Oct 2026")} />
          </label>
        </div>
        <label className="row">
          <input type="checkbox" checked={perm} onChange={(e) => setPerm(e.target.checked)} />
          <span>{tr("I have permission from the person whose voice this is to clone it.")}</span>
        </label>
        <p className="muted small">{tr("The recording is sent to")}{" "}{tr(ENGINES[via].label)}{" "}{tr("to create the voice.")}{" "}{isIw ? tr("Inworld asks you to confirm you hold the rights to the voice.") : tr("Cloning needs a plan that includes it.")}</p>
        <div>
          <button className="primary" disabled={!ready || busy} onClick={() => void go()}>
            {busy ? tr("Creating…") : tr("Create clone")}
          </button>
        </div>
      </div>
      {made && (
        <div className="card stack">
          <strong>{tr("{name} is in your library.", { name: made.name })}</strong>
          <p className="muted small">{tr("Hearing it makes a short Inworld line, so it asks first. The voice is saved with its consent record.")}</p>
          <div className="row">
            <button onClick={() => void hear()}>{tr("Hear {name}", { name: made.name })}</button>
            {heard && <audio controls src={heard} />}
          </div>
        </div>
      )}
    </>
  );
}


/** Who agreed to a voice and what the licence allows. A record and a reminder: it never blocks anything. */
function RightsEditor({ v, onChange }: { v: VoiceEntry; onChange: (p: Partial<VoiceEntry>) => void }) {
  const r = rightsFor(v, []);
  const today = new Date().toISOString().slice(0, 10);
  const c: Consent = v.consent ?? { speaker: "", basis: "other", reference: "", date: today };
  const setConsent = (p: Partial<Consent>) => {
    const next = { ...c, ...p, date: v.consent?.date ?? today };
    onChange({ consent: next.speaker.trim() || next.reference.trim() ? next : undefined });
  };
  return (
    <details className="small">
      <summary>
        {tr("Rights and consent")}{" "}
        <span className={r.level === "clear" ? "badge ok" : r.level === "missing" ? "badge warn" : "badge"}>
          {r.level === "clear" ? tr("clear") : r.level === "missing" ? tr("consent needed") : tr("to review")}
        </span>
      </summary>
      <div className="stack" style={{ marginTop: 8 }}>
        {r.issues.map((i) => (
          <p key={i} className="muted small">
            {i}
          </p>
        ))}
        <div className="row wrap">
          <label className="field" style={{ flex: 1, minWidth: 140 }}>
            {tr("Commercial use")}
            <select value={v.licence ?? "unknown"} onChange={(e) => onChange({ licence: e.target.value as LicenceUse, licenceChecked: today })}>
              {(Object.keys(LICENCE_LABEL) as LicenceUse[]).map((k) => (
                <option key={k} value={k}>
                  {tr(LICENCE_LABEL[k])}
                </option>
              ))}
            </select>
          </label>
          <label className="field" style={{ flex: 2, minWidth: 160 }}>
            {tr("Licence note")}
            <input type="text" value={v.licenceNote ?? ""} placeholder={tr("Where you checked, and when")} onChange={(e) => onChange({ licenceNote: e.target.value })} />
          </label>
        </div>
        <div className="row wrap">
          <label className="field" style={{ flex: 1, minWidth: 140 }}>
            {tr("Speaker")}
            <input type="text" value={c.speaker} onChange={(e) => setConsent({ speaker: e.target.value })} placeholder={tr("Whose voice it is")} />
          </label>
          <label className="field" style={{ flex: 1, minWidth: 160 }}>
            {tr("Basis")}
            <select value={c.basis} onChange={(e) => setConsent({ basis: e.target.value as ConsentBasis })}>
              {(Object.keys(BASIS_LABEL) as ConsentBasis[]).map((k) => (
                <option key={k} value={k}>
                  {tr(BASIS_LABEL[k])}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="field">
          {tr("Reference")}
          <input type="text" value={c.reference} onChange={(e) => setConsent({ reference: e.target.value })} placeholder={tr("Contract, release or email")} />
        </label>
      </div>
    </details>
  );
}
