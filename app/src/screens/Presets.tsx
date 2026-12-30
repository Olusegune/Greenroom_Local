import { pluralS } from "../i18n";
import { t as tr } from "../i18n";
import { useMemo, useState } from "react";
import { AGE_LABEL, type Age } from "../avatarLibrary";
import { useApp } from "../ctx";
import { engineLabel } from "../engineCaps";
import type { Engine, InworldModel } from "../engines";
import { ACCENT_QUALITY, ACCENT_QUALITY_LABEL, compatibleEngines, duplicatePreset, exportPresets, filterPresets, GENRE_LABEL, GENRES, importPresets, readiness, STARTER_PRESETS, type AccentQuality, type Gender, type Genre, type VoicePreset } from "../presets";
import { applyPreset, readyEnginesFrom, voicesFor } from "../presets/cast";
import { rankVoices, voiceGender } from "../presets/match";
import { auditionPlan } from "../presets/audition";
import AccentPanel from "./AccentPanel";
import { addReview, buildAccentTests, earnedQuality, exportReviews, importReviews, loadReviews, saveReviews, type AccentReview } from "../presets/accentTests";
import { APP_VERSION } from "../version";
import { addCustom, loadState, markRecent, removeCustom, saveState, toggleFavorite, type PresetState } from "../presets/state";
import { Empty, Note, PlayButton } from "../ui";
import { faceFor } from "../avatarLibrary";
import { useAvatars } from "../avatarState";
import { assignPresetFaces } from "../presets/portraits";
import { useSample } from "../useSample";
import { GENRE_HUE, GenreIcon } from "./genreArt";
import { ageBandOf, isLocalVoice, pickStandIn } from "../localStandIn";
import type { VoiceEntry } from "../types";

const MAX_COMPARE = 3;
const store = (): Storage | null => { try { return window.localStorage; } catch { return null; } };

export default function Presets() {
  const { project, library, keys, edit, go, toast, engines, saveLibrary } = useApp();
  const sample = useSample();
  const [state, setState] = useState<PresetState>(() => loadState(store()));
  const [reviews, setReviews] = useState<AccentReview[]>(() => loadReviews(store()));
  const [testing, setTesting] = useState<string | null>(null);
  const [genre, setGenre] = useState<Genre | null>(null);
  const [query, setQuery] = useState("");
  const [advanced, setAdvanced] = useState(false);
  const [age, setAge] = useState<Age | "">("");
  const [gender, setGender] = useState<Gender | "">("");
  const [quality, setQuality] = useState<AccentQuality | "">("");
  const [readyOnly, setReadyOnly] = useState(false);
  const [favOnly, setFavOnly] = useState(false);
  const [compare, setCompare] = useState<string[]>([]);
  const [casting, setCasting] = useState<string | null>(null);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [standPicked, setStandPicked] = useState<Record<string, string>>({});

  const all = useMemo(() => [...STARTER_PRESETS, ...state.custom], [state.custom]);
  const { manifest, store: avatarStore } = useAvatars();
  // A face from the existing portrait library for each preset. Appearance is never taken from accent or language.
  const faceIds = useMemo(() => assignPresetFaces(manifest, all), [manifest, all]);
  const faceOf = (id: string) => { const f = faceFor(faceIds.get(id), manifest, avatarStore); return f ? { src: f.small, id: faceIds.get(id)! } : undefined; };
  const byId = useMemo(() => new Map(all.map((p) => [p.id, p])), [all]);
  const ready = useMemo(() => readyEnginesFrom(keys, library), [keys, library]);
  const libraryEngines = useMemo(() => [...new Set(library.map((v) => v.provider))] as Engine[], [library]);
  const kept = useMemo(() => new Set(state.favorites), [state.favorites]);
  const accentTests = useMemo(() => buildAccentTests(all), [all]);
  const testOf = (presetId: string) => accentTests.find((t) => t.presetIds.includes(presetId));
  const saveReview = (next: AccentReview[]) => { setReviews(next); if (!saveReviews(store(), next)) toast("Could not save the review on this computer. It will be lost when Greenroom closes.", true); };

  const update = (next: PresetState) => {
    setState(next);
    if (!saveState(store(), next)) toast("Could not save this on this computer. It will be lost when Greenroom closes.", true);
  };

  const browsing = genre !== null || query.trim() !== "" || advanced || favOnly;
  const list = useMemo(() => {
    const base = filterPresets(all, { query, ...(genre ? { genre } : {}), ...(age ? { age } : {}), ...(gender ? { gender } : {}), ...(quality ? { accentQuality: quality } : {}), ...(favOnly ? { favoritesOnly: true } : {}) }, kept);
    return readyOnly ? base.filter((p) => readiness(p, ready, libraryEngines).state === "ready") : base;
  }, [all, query, genre, age, gender, quality, favOnly, readyOnly, kept, ready, libraryEngines]);

  const toggleCompare = (id: string) => setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= MAX_COMPARE ? (toast(`Compare up to ${MAX_COMPARE} at a time.`), c) : [...c, id]));

  const speakers = project ? project.characters.filter((c) => project.lines.some((l) => l.characterId === c.id)) : [];
  const castPreset = casting ? byId.get(casting) : undefined;

  const doExport = (presets: VoicePreset[], name: string) => {
    const url = URL.createObjectURL(new Blob([exportPresets(presets)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const doImport = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 1_000_000) return toast("That file is too large to be a preset file.", true);
    const r = importPresets(await file.text(), new Set(all.map((p) => p.id)));
    if (r.presets.length) update(addCustom(state, r.presets));
    toast(`${r.presets.length} preset${r.presets.length === 1 ? "" : pluralS} imported${r.skipped.length ? `, ${r.skipped.length} skipped (${r.skipped[0]!.reason})` : ""}.`, r.presets.length === 0);
  };

  const card = (p: VoicePreset) => (
    <PresetCard
      key={p.id}
      preset={p}
      face={faceOf(p.id)?.src}
      favorite={kept.has(p.id)}
      comparing={compare.includes(p.id)}
      ready={ready}
      libraryEngines={libraryEngines}
      voices={voicesFor(p, library, ready)}
      voiceId={picked[p.id]}
      onVoice={(id) => setPicked((s) => ({ ...s, [p.id]: id }))}
      onTag={(v, g) => saveLibrary((l) => l.map((x) => (x.id === v.id && x.provider === v.provider ? { ...x, gender: g } : x)))}
      test={testOf(p.id)}
      reviews={reviews}
      onTest={() => setTesting(p.id)}
      onFavorite={() => update(toggleFavorite(state, p.id))}
      onCompare={() => toggleCompare(p.id)}
      onAudition={(v) => { update(markRecent(state, p.id)); return sample(v, auditionPlan(p, v, engines.inworldModel).text); }}
      standIn={pickStandIn({ gender: p.gender, language: p.language, age: ageBandOf(p.ageRange) }, library)}
      localVoices={library.filter(isLocalVoice)}
      standInId={standPicked[p.id]}
      onStandIn={(id) => setStandPicked((s) => ({ ...s, [p.id]: id }))}
      localFirst={engines.localFirst === true}
      onAuditionLocal={(s) => { update(markRecent(state, p.id)); return sample(s, p.audition); }}
      inworldModel={engines.inworldModel}
      onCast={() => { update(markRecent(state, p.id)); setCasting(p.id); }}
      onDuplicate={() => { const d = duplicatePreset(p, new Set(all.map((x) => x.id))); update(addCustom(state, [d])); toast(`Copied as "${d.name}". Find it under its genre.`); }}
      onRemove={p.availability === "starter" ? undefined : () => { update(removeCustom(state, p.id)); setCompare((c) => c.filter((x) => x !== p.id)); }}
      go={go}
    />
  );

  return (
    <section className="presets">
      <div>
        <h1>{tr("Voice presets")}</h1>
        <p className="lede">{tr("Pick the kind of character you need. A preset describes a voice and how it acts; it carries no audio of its own. Pair it with a voice you have to hear it.")}</p>
      </div>

      <div className="row wrap preset-bar">
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr("Search: noir, child, Nigerian, narrator…")} aria-label={tr("Search presets")} />
        <button className="sm" aria-pressed={advanced} onClick={() => setAdvanced((a) => !a)}>{advanced ? tr("Hide filters") : tr("Advanced filters")}</button>
        <button className="sm" aria-pressed={favOnly} onClick={() => setFavOnly((f) => !f)}>{tr("★ Favorites")}{state.favorites.length ? ` (${state.favorites.length})` : ""}</button>
        <span className="grow" />
        <label className="sm ghost file-btn">{tr("Import")}<input type="file" accept="application/json,.json" hidden onChange={(e) => { void doImport(e.target.files?.[0]); e.target.value = ""; }} /></label>
        <button className="sm ghost" onClick={() => doExport(state.custom.length ? state.custom : filterPresets(all, {}), state.custom.length ? "my-voice-presets.json" : "voice-presets.json")} title={state.custom.length ? tr("Export the presets you made or imported") : tr("Export every preset")}>{tr("Export")}</button>
      </div>

      {advanced && (
        <div className="row wrap preset-filters" role="group" aria-label={tr("Filters")}>
          <label>{tr("Age")}<select value={age} onChange={(e) => setAge(e.target.value as Age | "")}><option value="">{tr("Any")}</option>{(Object.keys(AGE_LABEL) as Age[]).map((a) => <option key={a} value={a}>{tr(AGE_LABEL[a])}</option>)}</select></label>
          <label>{tr("Presentation")}<select value={gender} onChange={(e) => setGender(e.target.value as Gender | "")}><option value="">{tr("Any")}</option><option value="female">{tr("Female")}</option><option value="male">{tr("Male")}</option><option value="nonbinary">{tr("Nonbinary")}</option></select></label>
          <label>{tr("Accent review")}<select value={quality} onChange={(e) => setQuality(e.target.value as AccentQuality | "")}><option value="">{tr("Any")}</option>{ACCENT_QUALITY.map((q) => <option key={q} value={q}>{tr(ACCENT_QUALITY_LABEL[q])}</option>)}</select></label>
          <label className="check"><input type="checkbox" checked={readyOnly} onChange={(e) => setReadyOnly(e.target.checked)} />{" "}{tr("Only presets I can hear now")}</label>
        </div>
      )}

      {genre !== null && !query && (
        <div className="row"><button className="sm ghost" onClick={() => setGenre(null)}>{tr("← All genres")}</button><h2 className="grow">{tr(GENRE_LABEL[genre])}</h2></div>
      )}

      {!browsing && (
        <>
          <h2>{tr("Start with a genre")}</h2>
          <div className="genre-grid">
            {GENRES.map((g) => (
              <button key={g} className="genre-tile" style={{ "--g": GENRE_HUE[g] } as React.CSSProperties} onClick={() => setGenre(g)}>
                <span className="genre-icon"><GenreIcon genre={g} /></span>
                <span className="genre-text">
                  <strong>{tr(GENRE_LABEL[g])}</strong>
                  <span className="genre-count">{all.filter((p) => p.genre === g).length}{" "}{tr("presets")}</span>
                </span>
              </button>
            ))}
          </div>
          {state.recent.length > 0 && (
            <>
              <h2>{tr("Recently used")}</h2>
              <div className="grid preset-grid">{state.recent.map((id) => byId.get(id)).filter((p): p is VoicePreset => !!p).slice(0, 6).map(card)}</div>
            </>
          )}
        </>
      )}

      {browsing && (list.length === 0
        ? <Empty title={tr("Nothing matches")} action={<button className="sm" onClick={() => { setQuery(""); setGenre(null); setAge(""); setGender(""); setQuality(""); setReadyOnly(false); setFavOnly(false); }}>{tr("Clear filters")}</button>}>{readyOnly ? tr("No preset can be heard with the voices and engines you have now. Turn off “Only presets I can hear now” to see them all.") : tr("Try fewer words or another genre.")}</Empty>
        : <div className="grid preset-grid" aria-live="polite">{list.map(card)}</div>)}

      {compare.length > 0 && <CompareTable faceOf={(id) => faceOf(id)?.src} presets={compare.map((id) => byId.get(id)).filter((p): p is VoicePreset => !!p)} ready={ready} libraryEngines={libraryEngines} onClose={() => setCompare([])} />}

      {testing && (() => {
        const tp = byId.get(testing); const t = tp && testOf(tp.id);
        if (!tp || !t) return null;
        return (
          <AccentPanel
            test={t} base={tp.accent.quality} voices={voicesFor(tp, library, ready)} reviews={reviews}
            hear={(v, phrase) => sample(v, phrase)}
            onSave={(r) => saveReview(addReview(reviews, r))}
            onClose={() => setTesting(null)}
            onExport={() => { const url = URL.createObjectURL(new Blob([exportReviews(reviews)], { type: "application/json" })); const a = document.createElement("a"); a.href = url; a.download = "accent-reviews.json"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }}
            onImport={(f) => { void f.text().then((txt) => { const r = importReviews(txt); let next = reviews; for (const x of r.reviews) next = addReview(next, x); saveReview(next); toast(`${r.reviews.length} review${r.reviews.length === 1 ? "" : pluralS} imported${r.skipped ? `, ${r.skipped} skipped` : ""}. They count as community reviews at most.`, r.reviews.length === 0); }); }}
          />
        );
      })()}

      {castPreset && (
        <CastPanel
          preset={castPreset}
          characters={speakers}
          voices={voicesFor(castPreset, library, ready)}
          hasProject={!!project}
          initialVoice={picked[castPreset.id]}
          face={faceOf(castPreset.id)?.src}
          go={go}
          onClose={() => setCasting(null)}
          onApply={(characterId, voice, replace) => {
            const avatarId = faceOf(castPreset.id)?.id;
            const c = speakers.find((x) => x.id === characterId);
            if (!c) return;
            const res = applyPreset(c, castPreset, { ...(voice ? { voice } : {}), replace, ...(avatarId ? { avatarId } : {}), now: new Date().toISOString(), appVersion: APP_VERSION });
            edit((p) => ({ ...p, characters: p.characters.map((x) => (x.id === characterId ? res.character : x)) }), "preset-apply");
            toast(`${c.name} now follows "${castPreset.name}". ${voice ? `Voice: ${voice.name}.` : "No voice chosen yet."} Press Undo to revert.`);
            setCasting(null);
          }}
        />
      )}
    </section>
  );
}

function statusOf(p: VoicePreset, ready: Engine[], libraryEngines: Engine[]) {
  const r = readiness(p, ready, libraryEngines);
  return r.state === "ready" ? { cls: "ok", label: tr("Ready to hear") } : r.state === "needs_voice" ? { cls: "warn", label: tr("Requires voice selection") } : { cls: "warn", label: tr("Needs an engine") };
}

function PresetFace({ src, name, size = 56 }: { src?: string; name: string; size?: number }) {
  // The portrait is decoration: the name is always next to it, so it has no alt text of its own.
  return src
    ? <img className="preset-face" src={src} alt="" width={size} height={size} loading="lazy" decoding="async" />
    : <span className="preset-face fallback" style={{ width: size, height: size }} aria-hidden="true">{name.slice(0, 1)}</span>;
}

function PresetCard(props: {
  test?: import("../presets/accentTests").AccentTest | undefined; reviews: AccentReview[]; onTest: () => void; inworldModel?: InworldModel | undefined; preset: VoicePreset; face?: string | undefined; favorite: boolean; comparing: boolean; ready: Engine[]; libraryEngines: Engine[]; voices: VoiceEntry[]; voiceId: string | undefined; localVoices: VoiceEntry[]; standInId: string | undefined; onStandIn: (id: string) => void;
  onVoice: (id: string) => void; onTag: (v: VoiceEntry, gender: "male" | "female") => void; onFavorite: () => void; onCompare: () => void; onAudition: (v: VoiceEntry) => Promise<string>; standIn: VoiceEntry | null; localFirst: boolean; onAuditionLocal: (v: VoiceEntry) => Promise<string>; onCast: () => void; onDuplicate: () => void; onRemove: (() => void) | undefined; go: (t: "voices" | "models") => void;
}) {
  const { preset: p, voices } = props;
  const st = statusOf(p, props.ready, props.libraryEngines);
  const r = readiness(p, props.ready, props.libraryEngines);
  const ranked = rankVoices(p, voices);
  // the default is the voice that fits the preset best, never just the first one in the library
  // (a voice that does not fit is only used when the owner picks it by hand)
  const chosen = (ranked.find((x) => x.voice.id === props.voiceId) ?? (ranked[0] && ranked[0].fit !== "poor" ? ranked[0] : undefined))?.voice;
  const chosenFit = ranked.find((x) => x.voice.id === chosen?.id);
  const noFit = ranked.length > 0 && ranked[0]!.fit === "poor";  // the free preview runs on this PC: the best fitting local voice, or the one the owner picked
  const localRanked = rankVoices(p, props.localVoices);
  const standIn = props.localVoices.find((v) => v.id === props.standInId) ?? (localRanked[0] && localRanked[0].fit !== "poor" ? localRanked[0].voice : null); // never a stand-in of the wrong gender or age: no free preview is better than a male voice on a woman
  const engines = compatibleEngines(p);
  // The label a voice has earned from recorded reviews; without a review it is the label the preset shipped with.
  const quality = props.test && chosen ? earnedQuality(props.reviews, props.test.id, chosen.provider, chosen.name, p.accent.quality).quality : p.accent.quality;
  return (
    <article className="card preset-card" aria-label={p.name}>
      <header className="row between top">
        <PresetFace src={props.face} name={p.name} />
        <div className="grow">
          <h3>{p.name}</h3>
          <div className="muted small">{tr(GENRE_LABEL[p.genre])} · {p.language} · {p.ageRange.map((a) => AGE_LABEL[a]).join(", ")}{p.availability !== "starter" ? ` · ${p.availability}` : ""}</div>
        </div>
        <button className="sm ghost" aria-pressed={props.favorite} aria-label={props.favorite ? tr("Remove {name} from favorites", { name: p.name }) : tr("Add {name} to favorites", { name: p.name })} onClick={props.onFavorite}>{props.favorite ? "★" : "☆"}</button>
      </header>
      <p className="preset-desc">{p.description}</p>
      <div className="row wrap preset-tags">
        <span className="badge" title={tr(ACCENT_QUALITY_LABEL[p.accent.quality])}>{tr(p.accent.label)}</span>
        {(quality === "experimental" || quality === "unsupported") && <span className="badge warn" title={props.test && chosen ? earnedQuality(props.reviews, props.test.id, chosen.provider, chosen.name, p.accent.quality).because : tr("The accent is not yet reliable on this voice. Listen before you rely on it.")}>{tr(ACCENT_QUALITY_LABEL[quality])}</span>}
        <span className={`badge ${st.cls} status`}>{tr(st.label)}</span>
      </div>
      {r.state === "ready" && voices.length > 0 && (
        <label className="small preset-voice">{tr("Hear with")}
          <select value={chosen?.id ?? ""} onChange={(e) => props.onVoice(e.target.value)} aria-label={tr("Voice to hear {name} with", { name: p.name })}>
            {!chosen && <option value="">{tr("None of your voices fit: choose one anyway, or add a matching voice")}</option>}
            {(["good", "partial", "poor"] as const).map((f) => {
              const group = ranked.filter((x) => (f === "poor" ? x.fit === "poor" : x.fit === f));
              return group.length ? <optgroup key={f} label={f === "poor" ? tr("Does not fit this preset (different gender, age or language)") : f === "good" ? tr("Fits this preset") : tr("Could fit (not enough is known)")}>{group.map((x) => <option key={x.voice.id} value={x.voice.id}>{x.voice.name}</option>)}</optgroup> : null;
            })}
          </select>
        </label>
      )}
      {r.state === "ready" && chosen && chosenFit && (
        <div className={chosenFit.fit === "poor" ? "small warn-text" : chosenFit.fit === "good" ? "small fit-ok" : "muted small"} role="status">
          {chosenFit.fit === "good" ? tr("✓ Fits this preset") : chosenFit.notes.length ? tr("{n} It will play, but will not sound like the character.", { n: chosenFit.notes.join(" ") }) : tr("Not enough is known about this voice to say if it fits.")}
          {noFit ? tr(" None of your voices fit this preset. Add a matching voice in Voices.") : ""}
        </div>
      )}
      {r.state === "ready" && chosen && (p.gender === "male" || p.gender === "female") && !voiceGender(chosen) && (
        <div className="small warn-text" role="group" aria-label={tr("Say whether {name} is a male or female voice", { name: chosen.name })}>
          {tr("Is {name} a male or female voice?", { name: chosen.name })}{" "}
          <button className="sm" onClick={() => props.onTag(chosen, "male")}>{tr("Male")}</button>{" "}
          <button className="sm" onClick={() => props.onTag(chosen, "female")}>{tr("Female")}</button>
        </div>
      )}
      {r.state === "ready" && !chosen && voices.length > 0 && <div className="small warn-text" role="status">{tr("No voice in your library fits this preset (gender, age or language). Add a matching voice in Voices.")}</div>}
      <div className="row wrap preset-actions">
        {r.state === "ready" && chosen
          ? (standIn && !isLocalVoice(chosen)
            ? (<>
              <PlayButton label={props.localFirst ? tr("Audition (free)") : tr("Free preview")} get={() => props.onAuditionLocal(standIn!)} />
              <PlayButton label={props.localFirst ? tr("Real voice (credits)") : tr("Audition")} get={() => props.onAudition(chosen)} />
            </>)
            : <PlayButton label={tr("Audition")} get={() => props.onAudition(chosen)} />)
          : r.state === "needs_voice"
            ? <button className="sm" onClick={() => props.go("voices")}>{tr("Pick a voice")}</button>
            : <button className="sm" onClick={() => props.go("models")}>{tr("Set up an engine")}</button>}
        <span className="spacer" />
        <button className="sm primary" onClick={props.onCast}>{tr("Add to Cast")}</button>
      </div>
      <details className="preset-more">
        <summary>{tr("More")}</summary>
        <div className="stack">
          <div className="muted small">{tr("Works on:")}{" "}{engines.length ? engines.map(engineLabel).join(", ") : tr("no engine")}</div>
          {r.state === "ready" && chosen && !isLocalVoice(chosen) && localRanked.length > 0 && (
            <label className="small">{tr("Free preview voice")}
              <select value={standIn?.id ?? ""} onChange={(e) => props.onStandIn(e.target.value)} aria-label={tr("Local voice for the free preview of {name}", { name: p.name })}>
                {!standIn && <option value="">{tr("None of your free voices fit this preset")}</option>}
                {localRanked.map((x) => <option key={x.voice.id} value={x.voice.id}>{x.voice.name}{x.fit === "poor" ? tr(" (different gender or age)") : ""}</option>)}
              </select>
            </label>
          )}
          {r.state === "ready" && chosen && standIn && !isLocalVoice(chosen) && <div className="muted small">{tr("The free preview is {name}, a plain read on this PC. It does not sound like {name2}.", { name: standIn.name, name2: chosen.name })}</div>}
          {r.state === "ready" && chosen && (() => {
            const a = auditionPlan(p, chosen, props.inworldModel);
            return <div className="muted small">{a.directed ? "The audition reads “" + p.audition + "” with this preset's acting direction." : "The audition reads “" + p.audition + "” as a plain read."} {a.notSent.length ? "Not sent: " + a.notSent.join("; ") + "." : ""}{" "}{tr("Cloud voices ask before they spend.")}</div>;
          })()}
          <div className="row wrap">
            <button className="sm" aria-pressed={props.comparing} onClick={props.onCompare}>{props.comparing ? tr("Comparing") : tr("Compare")}</button>
            {props.test && <button className="sm ghost" onClick={props.onTest}>{tr("Listening test for this accent")}</button>}
            <button className="sm ghost" onClick={props.onDuplicate}>{tr("Duplicate to edit")}</button>
            {props.onRemove && <button className="sm ghost" onClick={props.onRemove}>{tr("Remove this preset")}</button>}
          </div>
        </div>
      </details>
    </article>
  );
}

function CompareTable({ presets, ready, libraryEngines, onClose, faceOf }: { presets: VoicePreset[]; ready: Engine[]; libraryEngines: Engine[]; onClose: () => void; faceOf: (id: string) => string | undefined }) {
  const rows: [string, (p: VoicePreset) => string][] = [
    ["Genre", (p) => GENRE_LABEL[p.genre]],
    ["Age", (p) => p.ageRange.map((a) => AGE_LABEL[a]).join(", ")],
    ["Language and accent", (p) => `${p.language}, ${p.accent.label} (${ACCENT_QUALITY_LABEL[p.accent.quality]})`],
    ["Pitch and pace", (p) => `${p.pitch}, pace ${p.acting.pace}`],
    ["Texture", (p) => p.texture],
    ["Emotional range", (p) => p.acting.emotionalRange.join(", ")],
    ["Works on", (p) => compatibleEngines(p).map(engineLabel).join(", ") || "no engine"],
    ["Status", (p) => statusOf(p, ready, libraryEngines).label],
  ];
  return (
    <div className="card lit compare" role="region" aria-label={tr("Compare presets")}>
      <div className="row between"><h2>{tr("Compare")}</h2><button className="sm ghost" onClick={onClose}>{tr("Clear")}</button></div>
      <div className="table-wrap">
        <table>
          <thead><tr><th scope="col"><span className="sr-only">{tr("Property")}</span></th>{presets.map((p) => <th key={p.id} scope="col"><PresetFace src={faceOf(p.id)} name={p.name} size={40} /> {p.name}</th>)}</tr></thead>
          <tbody>{rows.map(([label, f]) => <tr key={label}><th scope="row">{tr(label)}</th>{presets.map((p) => <td key={p.id}>{f(p)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {presets.length < 2 && <p className="muted small">{tr("Add another preset with Compare to see them side by side.")}</p>}
    </div>
  );
}

function CastPanel({ preset, face, characters, voices, hasProject, initialVoice, go, onClose, onApply }: { face?: string | undefined; preset: VoicePreset; characters: { id: string; name: string }[]; voices: VoiceEntry[]; hasProject: boolean; initialVoice: string | undefined; go: (t: "write" | "home" | "voices") => void; onClose: () => void; onApply: (characterId: string, voice: VoiceEntry | undefined, replace: boolean) => void }) {
  const { project } = useApp();
  const [who, setWho] = useState(characters[0]?.id ?? "");
  const ranked = rankVoices(preset, voices);
  const [voiceId, setVoiceId] = useState(initialVoice ?? (ranked[0] && ranked[0].fit !== "poor" ? ranked[0].voice.id : ""));
  const [replace, setReplace] = useState(false);
  const voice = voices.find((v) => v.id === voiceId);
  const character = project?.characters.find((c) => c.id === who);
  const preview = character ? applyPreset(character, preset, { ...(voice ? { voice } : {}), replace, ...(face ? { avatarId: "preview" } : {}) }) : null;
  return (
    <div className="card lit cast-panel" role="region" aria-label={tr("Add {name} to the cast", { name: preset.name })}>
      <div className="row between"><span className="row"><PresetFace src={face} name={preset.name} size={44} /><h2>{tr("Add “{name}” to the cast", { name: preset.name })}</h2></span><button className="sm ghost" onClick={onClose}>{tr("Close")}</button></div>
      {!hasProject ? (
        <Note kind="warn">{tr("Open a project first.")}{" "}<button className="sm" onClick={() => go("home")}>{tr("Open Projects")}</button></Note>
      ) : characters.length === 0 ? (
        <Note kind="warn">{tr("This project has no speaking characters yet.")}{" "}<button className="sm" onClick={() => go("write")}>{tr("Write the script")}</button></Note>
      ) : (
        <>
          <div className="row wrap">
            <label>{tr("Character")}<select value={who} onChange={(e) => setWho(e.target.value)}>{characters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label>{tr("Voice")}<select value={voiceId} onChange={(e) => setVoiceId(e.target.value)}>
              <option value="">{tr("Decide later")}</option>
              {ranked.map((x) => <option key={x.voice.id} value={x.voice.id}>{x.fit === "poor" ? "✗ " : x.fit === "good" ? "✓ " : ""}{x.voice.name} ({engineLabel(x.voice.provider)}){x.fit === "poor" ? tr(" - does not fit") : ""}</option>)}
            </select></label>
            <label className="check"><input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />{" "}{tr("Replace what is already in the profile")}</label>
          </div>
          {voices.length === 0 && <Note>{tr("No voice in your library works with this preset yet. You can still apply the profile now and pick a voice later.")}{" "}<button className="sm" onClick={() => go("voices")}>{tr("Open Voices")}</button></Note>}
          {preview && (
            <div className="small" aria-live="polite">
              <div>{tr("Will fill in:")}{" "}{preview.filled.length ? preview.filled.join(", ") : tr("nothing new")}.</div>
              {preview.kept.length > 0 && <div className="muted">{tr("Kept as you wrote it:")}{" "}{preview.kept.join(", ")}.</div>}
              {preview.warnings.map((w) => <Note key={w} kind="warn">{w}</Note>)}
            </div>
          )}
          <div className="row"><button className="primary" disabled={!who} onClick={() => onApply(who, voice, replace)}>{tr("Apply to character")}</button><span className="muted small">{tr("You can undo this. Nothing is generated and nothing is spent.")}</span></div>
        </>
      )}
    </div>
  );
}
