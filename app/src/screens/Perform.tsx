import { pluralS } from "../i18n";
import { t as tr } from "../i18n";
import { useCasting } from "../casting/useCasting";
import { useRef, useState, useSyncExternalStore } from "react";
import { useApp } from "../ctx";
import { PlanReview } from "./PlanReview";
import { ScriptDoctor } from "./ScriptDoctor";
import { CharacterFace } from "./AvatarBrowser";
import { TakeCompare } from "./TakeCompare";
import { applySuggestion, cleanWritten, describe, parsePlans, parseSceneDirections, planSystem, type PlanSuggestion, sceneBatches, sceneDirectionSystem, type SceneDirection, isDirected, parseDirector, systemPrompt, userPrompt, writeDirectionSystem, writeDirectionUser, type DirectorResult } from "../director";
import { DirectorPanel } from "./DirectorPanel";
import { effectiveLine, isDefaultPerformance, migratePerformance } from "../performance";
import { ACTING_PRESETS, applyPreset as applyActingPreset } from "../acting";
import { steers } from "../inworld";
import { actsOnWords } from "../engineCaps";
import { dictFor } from "../voiceDna";
import { noteFit } from "../direct";
import ActingBrief from "./ActingBrief";
import { VARIATIONS, type VariationId } from "../acting";
import { applyPreset, chosenTake, cleanNote, ALL_SOUND_TAGS, EMOTIONS, hasStyle, MORE_SOUNDS, NOTE_MAX, PRESETS, pushHistory, SOUNDS, STYLES, toggleIn, toggleStyle, vkUnsupported } from "../direct";
import { VisualLine } from "../VisualLine";
import { api } from "../api";
import { ENGINES, ENGINE_ORDER, directorBillingLine, directorLabel, directorReady, qualityFormat, soundEngineOf } from "../engines";
import { askCloud } from "../directorCall";
import { useLocalDirectorReady } from "../localDirector";
import { assembledFor, makeBeatTake, makeSound, makeTake, modelLabel, neighboursOf, plan, remakeBeat, requestsFor, type CastingCheck, type Model } from "../generate";
import { beatsFor, hasBeats, isAssembled } from "../beats";
import { migrateReactions, reuse, saveReaction } from "../reactions";
import ReVoiceDialog from "./ReVoiceDialog";
import OwnAudioDialog from "./OwnAudioDialog";
import { Pause, Play, Sparkle, Stop, Trash } from "../icons";
import { parsePlayback, pausePlayback, playbackSnapshot, resumePlayback, stopPlayback, subscribePlayback, takeBuffer, takeUrl } from "../media";
import { wordCount } from "../analysis";
import { validateClip } from "../soundQa";
import { addReference, makeReference, migrateDna } from "../voiceDna";
import { audioPlan, previewScene } from "../preview";
import { uid } from "../script";
import type { Character, Line, Pronunciation, SoundEvent, VoiceEntry } from "../types";
import { Empty, Note, PlayButton } from "../ui";
import { ledgerTotal, money, shortHash } from "../trust";
import type { Take } from "../types";

/**
 * Makes the audio for a sound cue that has none yet (one that came from the script's [SFX: ...] lines). The caller has already asked the
 * owner about cost. Returns the event with its clip and the automatic checks attached.
 */
async function renderCue(projectId: string, ev: SoundEvent, engines: ReturnType<typeof useApp>["engines"]): Promise<SoundEvent> {
  const isEleven = soundEngineOf(engines).id === "elevenlabs";
  const options = isEleven ? { loop: ev.loop, promptInfluence: ev.promptInfluence, sfxModel: ev.model ?? engines.elevenSfxModel ?? "eleven_text_to_sound_v3" } : {};
  const t = await makeSound(projectId, ev.prompt, ev.seconds, qualityFormat(engines.quality), soundEngineOf(engines).provider, options);
  let qa: { peakDb: number; lufs: number | null; issues: string[] } | undefined;
  try {
    const b = await takeBuffer(projectId, t.id);
    const q = validateClip(Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)), b.sampleRate, { requestedSeconds: ev.seconds, kind: "sound" });
    qa = { peakDb: Number(q.peakDb.toFixed(1)), lufs: q.lufs === null ? null : Number(q.lufs.toFixed(1)), issues: q.issues.map((i) => i.text) };
  } catch {
    /* the checks are a bonus; the clip is kept either way */
  }
  return { ...ev, ...("sfxModel" in options && options.sfxModel ? { model: options.sfxModel } : {}), take: { ...t, qa } };
}

export default function Perform() {
  const localDirector = useLocalDirectorReady();
  const { project, edit, library, confirmSpend, toast, go, engines, saveEngines, keys, priceLines, addLedger } = useApp();
  const model: Model = engines.elevenModel;
  const setModel = (m: Model) => saveEngines({ ...engines, elevenModel: m });
  const [running, setRunning] = useState<{ done: number; total: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const pb = parsePlayback(useSyncExternalStore(subscribePlayback, playbackSnapshot));
  const scenePaused = playing && pb.source === "scene" && pb.state === "paused";
  const [thinking, setThinking] = useState(false);
  const [review, setReview] = useState<DirectorResult | null>(null);
  const [sceneReview, setSceneReview] = useState<SceneDirection[] | null>(null);
  const [sceneThinking, setSceneThinking] = useState(false);
  const [planReview, setPlanReview] = useState<PlanSuggestion[] | null>(null);
  const [planThinking, setPlanThinking] = useState(false);
  const [doctor, setDoctor] = useState(false);
  const [section, setSection] = useState<"lines" | "reactions">("lines");
  const [view, setViewState] = useState<PerformView>(() => {
    try {
      const v = localStorage.getItem("greenroom.performView");
      return v === "simple" || v === "advanced" ? v : "director";
    } catch {
      return "director";
    }
  });
  const setView = (v: PerformView) => {
    setViewState(v);
    try {
      localStorage.setItem("greenroom.performView", v);
    } catch {
      /* a remembered view is a convenience only */
    }
  };
  const stop = useRef(false);
  // The latest project and library, read at the moment each take is made: a run that started with one voice must notice the voice changed.
  const live = useRef({ project, library });
  live.current = { project, library };
  const castingFor = (line: Line): CastingCheck => ({ character: live.current.project?.characters.find((c) => c.id === line.characterId), library: live.current.library, context: { commercial: live.current.project?.commercial === true } });
  if (!project) return <section><h1>{tr("Perform")}</h1><Empty title={tr("Open a project first")} action={<button className="primary" onClick={() => go("home")}>{tr("Open Projects")}</button>}>{tr("Create or open a project, then direct lines and generate takes here.")}</Empty></section>;

  const dict: Pronunciation[] = project.pronunciations ?? [];
  // A character's own pronunciations are added to the project's for their lines only.
  const dictOf = (l: Line): Pronunciation[] => dictFor(dict, project.characters.find((c) => c.id === l.characterId)?.dna);
  const charOf = (l: Line): Character | undefined => project.characters.find((c) => c.id === l.characterId);
  const voiceOf = (l: Line): VoiceEntry | undefined => library.find((v) => v.id === charOf(l)?.voiceId);
  const patchLine = (id: string, fn: (l: Line) => Line, key?: string) => edit((p) => ({ ...p, lines: p.lines.map((l) => (l.id === id ? fn(l) : l)) }), key);

  const spend = (lines: Line[]) => {
    const chars = lines.reduce((n, l) => n + (voiceOf(l) ? requestsFor(l, voiceOf(l)!, model, dictOf(l), { inworldModel: engines.inworldModel }).reduce((m, r) => m + r.text.length, 0) : 0), 0);
    return { chars, voices: [...new Set(lines.map((l) => voiceOf(l)?.name).filter(Boolean))].join(", ") };
  };

  const make = async (line: Line, count = 1, variations?: VariationId[]): Promise<boolean> => {
    const voice = voiceOf(line);
    if (!voice) {
      toast("Choose a voice for this character on the Cast screen first.", true);
      return false;
    }
    const runs: (VariationId | undefined)[] = variations ?? Array.from({ length: count }, () => undefined);
    const planned = runs.flatMap((v) => requestsFor(line, voice, model, dictOf(line), { inworldModel: engines.inworldModel, language: project.characters.find((c) => c.id === line.characterId)?.language, variation: v }));
    const requests = planned.length;
    const chars = planned.reduce((n, r) => n + r.text.length, 0);
    const e = ENGINES[voice.provider];
    const pl = plan(line, voice, model, dictOf(line), { inworldModel: engines.inworldModel });
    const beatNotSent = voice.provider !== "inworld" ? (pl.notSent ?? []).map((n) => `Not sent: ${n}`) : [];
    const extra: string[] = voice.provider === "inworld" ? [`Character: ${charOf(line)?.name ?? "?"}`, `Model: ${pl.modelId}`, ...(pl.notSent ?? []).map((n) => `Not sent: ${n}`)] : !e.tags && vkUnsupported(effectiveLine(line)).length ? [`${e.label} cannot make: ${vkUnsupported(effectiveLine(line)).join(", ")}. Those will be left out.`] : [];
    if (!e.local) {
      const price = priceLines([{ kind: "speech", engine: voice.provider, chars }]);
      const ok = await confirmSpend({ title: runs.length > 1 ? (variations ? tr("Make {n} interpretations?", { n: runs.length }) : tr("Make {n} takes?", { n: runs.length })) : tr("Make a take?"), lines: [`${chars} characters (${runs.length} take${runs.length > 1 ? pluralS : ""}${variations ? `: ${variations.join(", ")}` : ""})`, ...(requests > runs.length ? [`${requests} requests: each phrase is made separately and joined`] : []), `Voice: ${voice.name}`, ...extra, ...beatNotSent, ...price.lines], warn: price.warn, skipKey: runs.length > 1 ? undefined : "take" });
      if (!ok) return false;
    }
    try {
      for (let i = 0; i < runs.length; i++) {
        const t = await (assembledFor(line, voice, { inworldModel: engines.inworldModel }) ? makeBeatTake : makeTake)(project.id, line, voice, model, dictOf(line), qualityFormat(engines.quality), { inworldModel: engines.inworldModel, language: project.characters.find((c) => c.id === line.characterId)?.language, variation: runs[i], casting: castingFor(line), neighbours: neighboursOf(live.current.project?.lines ?? project.lines, line) });
        // A set of interpretations never replaces a take you already chose.
        patchLine(line.id, (l) => ({ ...l, takes: [...l.takes, t], chosen: variations ? l.chosen ?? t.id : t.id }), "~take");
        const sent = t.provenance?.chars ?? chars;
        addLedger({ kind: "speech", engine: e.label, chars: sent, items: [{ kind: "speech", engine: voice.provider, chars: sent }] });
      }
      return true;
    } catch (e2) {
      toast((e2 as Error).message, true);
      return false;
    }
  };

  const makeAll = async () => {
    const todo = project.lines.filter((l) => l.takes.length === 0 && voiceOf(l));
    if (todo.length === 0) return toast("Every line already has a take.");
    const paid = todo.filter((l) => !ENGINES[voiceOf(l)!.provider].local);
    if (paid.length > 0) {
      const s = spend(paid);
      const price = priceLines(paid.map((l) => ({ kind: "speech" as const, engine: voiceOf(l)!.provider, chars: requestsFor(l, voiceOf(l)!, model, dictOf(l), { inworldModel: engines.inworldModel }).reduce((m, r) => m + r.text.length, 0) })));
      const ok = await confirmSpend({ title: tr("Make all the missing takes?"), lines: [`${paid.length} lines, ${s.chars} characters${paid.length < todo.length ? ` (${todo.length - paid.length} more run offline, free)` : ""}`, `Voices: ${s.voices}`, "One take per line. You can make more later.", ...price.lines], warn: price.warn });
      if (!ok) return;
    }
    stop.current = false;
    setRunning({ done: 0, total: todo.length });
    for (let i = 0; i < todo.length; i++) {
      if (stop.current) break;
      const line = todo[i]!;
      try {
        const v = voiceOf(line)!;
        // Read the voice again NOW: the owner may have changed it since this run began.
        const nowChar = live.current.project?.characters.find((c) => c.id === line.characterId);
        const nowVoice = live.current.library.find((x) => x.id === nowChar?.voiceId) ?? v;
        const t = await (assembledFor(line, nowVoice, { inworldModel: engines.inworldModel }) ? makeBeatTake : makeTake)(project.id, line, nowVoice, model, dictOf(line), qualityFormat(engines.quality), { inworldModel: engines.inworldModel, language: project.characters.find((c) => c.id === line.characterId)?.language, casting: castingFor(line), neighbours: neighboursOf(live.current.project?.lines ?? project.lines, line) });
        patchLine(line.id, (l) => ({ ...l, takes: [...l.takes, t], chosen: t.id }), "~take");
        const sent = t.provenance?.chars ?? 0;
        addLedger({ kind: "speech", engine: ENGINES[v.provider].label, chars: sent, items: [{ kind: "speech", engine: v.provider, chars: sent }] });
      } catch (e) {
        toast(`Stopped at line ${project.lines.indexOf(line) + 1}: ${(e as Error).message}`, true);
        break;
      }
      setRunning({ done: i + 1, total: todo.length });
    }
    setRunning(null);
  };

  /** The sound cues that have no clip yet, with the line each belongs to. */
  const missingCues = project.lines.flatMap((l) => l.events.filter((e) => !e.take).map((e) => ({ line: l, event: e })));
  const makeAllSounds = async () => {
    if (missingCues.length === 0) return toast("Every sound already has a clip.");
    const free = !!soundEngineOf(engines).free;
    if (!free) {
      const price = priceLines([{ kind: "sound", count: missingCues.length }]);
      const ok = await confirmSpend({ title: tr("Make all the missing sounds?"), lines: [`${missingCues.length} sound clips, about ${missingCues.reduce((n, c) => n + c.event.seconds, 0)} seconds in all`, `Uses ${soundEngineOf(engines).label} credits`, "One clip is made for each, in script order. You can stop at any time.", ...price.lines], warn: price.warn });
      if (!ok) return;
    }
    stop.current = false;
    setRunning({ done: 0, total: missingCues.length });
    for (let i = 0; i < missingCues.length; i++) {
      if (stop.current) break;
      const { line, event } = missingCues[i]!;
      try {
        const made = await renderCue(project.id, event, engines);
        patchLine(line.id, (l) => ({ ...l, events: l.events.map((x) => (x.id === event.id ? made : x)) }), "~sfx");
        if (!free) addLedger({ kind: "sound", engine: soundEngineOf(engines).ledger, chars: event.prompt.length, items: [{ kind: "sound", count: 1 }], note: event.prompt.slice(0, 60) });
      } catch (e) {
        toast(`Stopped at sound ${i + 1} of ${missingCues.length}: ${(e as Error).message}`, true);
        break;
      }
      setRunning({ done: i + 1, total: missingCues.length });
    }
    setRunning(null);
  };

  const playAll = async () => {
    if (playing) {
      stopPlayback();
      return setPlaying(false);
    }
    const p = audioPlan(project);
    if (p.items.length === 0) return toast("Make at least one take first.", true);
    setPlaying(true);
    try {
      await previewScene(project, () => setPlaying(false));
    } catch (e) {
      toast((e as Error).message, true);
      setPlaying(false);
    }
  };

  const askDirector = async () => {
    const chars = userPrompt(project).length + systemPrompt().length;
    const local = engines.directorEngine === "local";
    const price = priceLines([{ kind: "director" }]);
    if (!local) {
      const ok = await confirmSpend({ title: tr("Ask the AI Director?"), lines: [`Sends your script (${project.lines.length} lines, about ${chars} characters) to ${directorLabel(engines)}`, "It only suggests. You review everything before anything changes.", directorBillingLine(engines), ...price.lines], warn: price.warn });
      if (!ok) return;
    }
    setThinking(true);
    try {
      const reply = local ? await api.directorLocalComplete(systemPrompt(), userPrompt(project)) : await askCloud(engines, systemPrompt(), userPrompt(project));
      if (!local) addLedger({ kind: "director", engine: directorLabel(engines), chars, items: [{ kind: "director" }] });
      setReview(parseDirector(reply, project.lines.map((l) => l.id)));
    } catch (e) {
      toast((e as Error).message, true);
    }
    setThinking(false);
  };

  const askScene = async () => {
    const local = engines.directorEngine === "local";
    const sys = sceneDirectionSystem();
    const groups = sceneBatches(project.lines);
    const chars = groups.reduce((n, g) => n + userPrompt({ ...project, lines: g }).length + sys.length, 0);
    if (!local) {
      const price = priceLines(groups.map(() => ({ kind: "director" as const })));
      const ok = await confirmSpend({ title: tr("Direct the whole scene with AI?"), lines: [`Sends your script (${project.lines.length} lines, about ${chars} characters in ${groups.length} request${groups.length === 1 ? "" : pluralS}) to ${directorLabel(engines)}`, "It writes a full direction for every line. You review and edit them before anything changes.", directorBillingLine(engines), ...price.lines], warn: price.warn });
      if (!ok) return;
    }
    setSceneThinking(true);
    try {
      const found: SceneDirection[] = [];
      for (const g of groups) {
        const usr = userPrompt({ ...project, lines: g });
        const reply = local ? await api.directorLocalComplete(sys, usr) : await askCloud(engines, sys, usr);
        if (!local) addLedger({ kind: "director", engine: directorLabel(engines), chars: sys.length + usr.length, items: [{ kind: "director" }] });
        found.push(...parseSceneDirections(reply, g.map((l) => l.id)));
      }
      if (found.length === 0) throw new Error("The director did not write any directions. Try again.");
      setSceneReview(found);
    } catch (e) {
      toast((e as Error).message, true);
    }
    setSceneThinking(false);
  };

  const askPlans = async () => {
    const local = engines.directorEngine === "local";
    const sys = planSystem();
    const groups = sceneBatches(project.lines);
    const chars = groups.reduce((n, g) => n + userPrompt({ ...project, lines: g }).length + sys.length, 0);
    if (!local) {
      const price = priceLines(groups.map(() => ({ kind: "director" as const })));
      const ok = await confirmSpend({ title: tr("Plan the performance with AI?"), lines: [`Sends your script (${project.lines.length} lines, about ${chars} characters in ${groups.length} request${groups.length === 1 ? "" : pluralS}) to ${directorLabel(engines)}`, "It plans what each character wants, hides and does with their body. You review and edit before anything changes.", directorBillingLine(engines), ...price.lines], warn: price.warn });
      if (!ok) return;
    }
    setPlanThinking(true);
    try {
      const found: PlanSuggestion[] = [];
      for (const g of groups) {
        const usr = userPrompt({ ...project, lines: g });
        const reply = local ? await api.directorLocalComplete(sys, usr) : await askCloud(engines, sys, usr);
        if (!local) addLedger({ kind: "director", engine: directorLabel(engines), chars: sys.length + usr.length, items: [{ kind: "director" }] });
        found.push(...parsePlans(reply, g.map((l) => l.id)));
      }
      if (found.length === 0) throw new Error("The director did not plan anything for these lines. Try again.");
      setPlanReview(found);
    } catch (e) {
      toast((e as Error).message, true);
    }
    setPlanThinking(false);
  };

  if (project.lines.length === 0) {
    return (
      <section>
        <h1>{tr("Perform")}</h1>
        <Empty
          title={tr("Nothing to direct yet")}
          action={
            <button className="primary" onClick={() => go("write")}>
              {tr("Write the script")}
            </button>
          }
        >
          {tr("Add some lines first.")}
        </Empty>
      </section>
    );
  }

  const missing = project.lines.filter((l) => l.takes.length === 0).length;
  const noVoice = project.lines.filter((l) => !voiceOf(l)).length;

  return (
    <section>
      <div className="perform-hero">
        <div>
          <h1>{tr("Perform")}</h1>
          <p className="lede">{tr("Direct expressive performances. Write how each line should be played, make takes and keep the best. Nothing is generated until you confirm.")}</p>
        </div>
        <label className="field hero-model">
          {tr("ElevenLabs model")}
          <select value={model} onChange={(e) => setModel(e.target.value as Model)}>
            <option value="eleven_v4">{tr("Eleven v4 (newest, best)")}</option>
            <option value="eleven_v3">{tr("Eleven v3")}</option>
          </select>
        </label>
      </div>
      <div className="perform-tabs" role="tablist" aria-label={tr("How much to show")}>
        {([["simple", "Quick Perform", "Voice, direction, make a take, play"], ["director", "Director", "Adds objective, subtext, feeling, body, beats and acting presets"], ["advanced", "Advanced", "Adds speed, level, position, pauses, every sound and the exact text sent"]] as const).map(([id, label, tip]) => (
          <button key={id} role="tab" aria-selected={section === "lines" && view === id} className="ptab" title={tip} onClick={() => { setSection("lines"); setView(id); }}>
            {tr(label)}
          </button>
        ))}
        <button role="tab" aria-selected={section === "reactions"} className="ptab" title={tr("Sound clips saved for each character, ready to reuse for free")} onClick={() => setSection("reactions")}>
          {tr("Reaction Library")}
        </button>
      </div>
      <div className="perform-tools row wrap">
          <button className="tool" onClick={() => void askDirector()} disabled={thinking || !directorReady(engines, keys, localDirector)} title={directorReady(engines, keys, localDirector) ? "" : engines.directorEngine === "local" ? tr("Install the local Director in Model Center first") : tr("Add your Kie key in Settings first")}>
            <Sparkle size={16} /> {thinking ? tr("The director is reading…") : tr("Direct with AI")}
          </button>
          <button className="tool" onClick={() => void askScene()} disabled={sceneThinking || !directorReady(engines, keys, localDirector)} title={directorReady(engines, keys, localDirector) ? tr("Writes a full direction for every line, following each character's feeling through the scene") : engines.directorEngine === "local" ? tr("Install the local Director in Model Center first") : tr("Add your Kie key in Settings first")}>
            <Sparkle size={16} /> {sceneThinking ? tr("Directing the scene…") : tr("Direct whole scene")}
          </button>
          <button className="tool" onClick={() => void askPlans()} disabled={planThinking || !directorReady(engines, keys, localDirector)} title={directorReady(engines, keys, localDirector) ? tr("Plans what each character wants, hides and does with their body, line by line") : engines.directorEngine === "local" ? tr("Install the local Director in Model Center first") : tr("Add your Kie key in Settings first")}>
            <Sparkle size={16} /> {planThinking ? tr("Planning the performance…") : tr("Plan the performance")}
          </button>
          <button className="tool" onClick={() => setDoctor(true)} title={tr("Suggests breath, pronunciation, emphasis and rhythm fixes. Nothing changes until you press Apply.")}>
            {tr("Script Doctor")}
          </button>
      </div>
      {noVoice > 0 && (
        <Note kind="warn">
          {noVoice === 1 ? tr("{n} line has no voice yet.", { n: noVoice }) : tr("{n} lines have no voice yet.", { n: noVoice })}{" "}
          <button className="sm" onClick={() => go(library.length > 0 ? "cast" : "voices")}>
            {library.length > 0 ? tr("Auto-cast on the Cast screen") : tr("Find or make a voice")}
          </button>
        </Note>
      )}
      {section === "reactions" ? (
        <ReactionLibrary />
      ) : (
      <div className="perform-layout">
      <div className="perform-lines stack">
      {project.scenes.map((title, si) => {
        const lines = project.lines.filter((l) => l.scene === si);
        if (lines.length === 0) return null;
        return (
          <div key={si} className="stack">
            <h3 className="scene-title">{title}</h3>
            {lines.map((line) => (
              <LineCard key={line.id} line={line} index={project.lines.indexOf(line) + 1} character={charOf(line)} voice={voiceOf(line)} model={model} dict={dictOf(line)} patch={(fn) => patchLine(line.id, fn)} make={make} view={view} onDirector={() => setView(view === "simple" ? "director" : view)} />
            ))}
          </div>
        );
      })}
      </div>
      <CharacterRail />
      </div>
      )}
      <div className="bar">
        {running ? (
          <>
            <div style={{ flex: 1 }}>
              <div className="progress" aria-hidden="true">
                <i style={{ width: `${(running.done / running.total) * 100}%` }} />
              </div>
              <span className="small muted" role="status">{tr("Making takes: {done} of {total}", { done: running.done, total: running.total })}</span>
            </div>
            <button onClick={() => (stop.current = true)}>{tr("Stop after this one")}</button>
          </>
        ) : (
          <>
            <span className="muted">
              {project.lines.length - missing}{" "}{tr("of")}{" "}{project.lines.length}{" "}{tr("lines have takes")}
              {ledgerTotal(project.ledger) > 0 && <>{" "}{tr("· spent so far")}{" "}{money(ledgerTotal(project.ledger), engines.prices?.currency ?? "USD")}</>}
            </span>
            <span className="spacer" />
            {missing > 0 && (
              <button onClick={() => void makeAll()} disabled={noVoice > 0}>
                {missing === 1 ? tr("Make all {n} missing take", { n: missing }) : tr("Make all {n} missing takes", { n: missing })}…
              </button>
            )}
            {missingCues.length > 0 && (
              <button onClick={() => void makeAllSounds()} title={tr("The [SFX: ...] cues from your script have no audio yet")}>
                {missingCues.length === 1 ? tr("Make all {n} missing sound", { n: missingCues.length }) : tr("Make all {n} missing sounds", { n: missingCues.length })}…
              </button>
            )}
            {playing && (
              <button onClick={() => (scenePaused ? resumePlayback() : pausePlayback())} aria-label={scenePaused ? tr("Resume the scene") : tr("Pause the scene")}>
                {scenePaused ? <Play size={14} /> : <Pause size={14} />} {scenePaused ? tr("Resume") : tr("Pause")}
              </button>
            )}
            <button className="primary" onClick={() => void playAll()} disabled={project.lines.length === missing}>
              {playing ? <Stop size={14} /> : <Play size={14} />} {playing ? tr("Stop") : tr("Play the scene")}
            </button>
            <button onClick={() => go("export")}>{tr("Export")}</button>
          </>
        )}
      </div>
      {review && <DirectorReview result={review} onClose={() => setReview(null)} />}
      {sceneReview && <SceneReview items={sceneReview} onClose={() => setSceneReview(null)} />}
      {planReview && <PlanReview items={planReview} onClose={() => setPlanReview(null)} />}
      {doctor && <ScriptDoctor onClose={() => setDoctor(false)} inworld={(id) => { const l = project.lines.find((x) => x.id === id); return !!l && voiceOf(l)?.provider === "inworld"; }} />}
    </section>
  );
}

const phrasesCount = (l: Line): number => beatsFor(l).length;

/** The four things a director checks at a glance. They show what is set and open the Director panel; they never change anything themselves. */
function summaryTiles(line: Line, labelOf: (list: { tag: string; label: string }[], t: string) => string): { name: string; value: string }[] {
  const plan = migratePerformance(line.performance);
  const end = plan?.arc[plan.arc.length - 1];
  const emotion = line.direction.emotion ? labelOf(EMOTIONS, line.direction.emotion) : end && end.emotion !== "neutral" ? end.emotion[0]!.toUpperCase() + end.emotion.slice(1) : "None set";
  const delivery = plan?.direction ? plan.direction.slice(0, 28) : line.direction.note?.trim() ? line.direction.note.trim().split(/[.,;]/)[0]!.slice(0, 28) : "None set";
  const pace = line.direction.speed * (plan?.pace ?? 1);
  const strength = end ? (end.intensity >= 0.7 ? "High" : end.intensity >= 0.4 ? "Moderate" : "Low") : "None set";
  return [{ name: "Emotion", value: emotion }, { name: "Delivery", value: delivery }, { name: "Pace", value: pace < 0.9 ? "Slow" : pace > 1.1 ? "Fast" : "Measured" }, { name: "Intensity", value: strength }];
}

type PerformView = "simple" | "director" | "advanced";

/** The cast at a glance: who speaks, with which voice, and how many of their lines have takes. Press a name to jump to their first line. */
function CharacterRail() {
  const { project, library, go } = useApp();
  const speaking = project!.characters.filter((c) => project!.lines.some((l) => l.characterId === c.id));
  return (
    <aside className="perform-rail" aria-label={tr("Characters")}>
      <h3>{tr("Characters")}</h3>
      {speaking.map((c) => {
        const v = library.find((x) => x.id === c.voiceId);
        const mine = project!.lines.filter((l) => l.characterId === c.id);
        const done = mine.filter((l) => l.takes.length > 0).length;
        return (
          <div key={c.id} className="rail-char">
            <CharacterFace character={c} voice={v} size={44} />
            <button className="rc-text" onClick={() => document.getElementById(`line-${mine[0]!.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })} title={tr("Jump to {name}'s first line", { name: c.name })}>
              <strong>{c.name}</strong>
              <span className="muted small">{v ? `${v.name} · ${ENGINES[v.provider].label}` : tr("No voice yet")}{c.casting?.draft && !c.casting.approval ? tr(" · agent's draft, not approved") : ""}</span>
              <span className="muted small">{tr("{done} of {n} lines have takes", { done: done, n: mine.length })}</span>
            </button>
          </div>
        );
      })}
      <button className="sm" onClick={() => go("cast")}>
        {tr("Cast and profiles")}
      </button>
      <p className="muted small">{tr("Press a face to change a character's picture.")}</p>
    </aside>
  );
}

/** Every character's saved reactions in one place: play them, or remove them. Reusing one on a line is free. */
function ReactionLibrary() {
  const { project, edit, library } = useApp();
  const who = project!.characters.filter((c) => project!.lines.some((l) => l.characterId === c.id));
  return (
    <div className="stack">
      <p className="muted">{tr("Sound clips you saved with Save to reactions. On any line of that character, the sound box offers them to reuse for free.")}</p>
      {who.map((c) => {
        const v = library.find((x) => x.id === c.voiceId);
        const list = migrateReactions(c.reactions);
        return (
          <div key={c.id} className="card stack">
            <div className="row">
              <CharacterFace character={c} voice={v} size={40} />
              <strong className="speaker">{c.name}</strong>
              <span className="muted small">{tr("{n} saved", { n: list.length })}</span>
            </div>
            {list.length === 0 && <p className="muted small">{tr("None yet. Make a sound clip on one of their lines and press Save to reactions.")}</p>}
            {list.map((r) => (
              <div key={r.id} className="take">
                <PlayButton label={r.prompt.slice(0, 26) || r.id} get={() => takeUrl(project!.id, r.take.id)} />
                <span className="muted small num">{r.take.seconds.toFixed(1)}s</span>
                <span className="small">{r.prompt}</span>
                <span className="spacer" />
                <button className="sm icon ghost" aria-label={tr("Remove {prompt}", { prompt: r.prompt })} onClick={() => edit((p) => ({ ...p, characters: p.characters.map((x) => (x.id === c.id ? { ...x, reactions: migrateReactions(x.reactions).filter((y) => y.id !== r.id) } : x)) }))}>
                  <Trash size={14} />
                </button>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

function SceneReview({ items, onClose }: { items: SceneDirection[]; onClose: () => void }) {
  const { project, edit, toast } = useApp();
  const lineOf = (id: string) => project!.lines.find((l) => l.id === id)!;
  const [text, setText] = useState<Record<string, string>>(() => Object.fromEntries(items.map((i) => [i.id, i.direction])));
  const [keepMine, setKeepMine] = useState(true);
  const mine = (id: string) => !!(lineOf(id).direction.note ?? "").trim();
  const [picked, setPicked] = useState<Set<string>>(() => new Set(items.filter((i) => !mine(i.id)).map((i) => i.id)));
  const apply = () => {
    edit((p) => ({ ...p, lines: p.lines.map((l) => (picked.has(l.id) && cleanNote(text[l.id]) ? { ...l, direction: { ...l.direction, note: cleanNote(text[l.id]) } } : l)) }));
    toast(`Wrote direction for ${picked.size} line${picked.size === 1 ? "" : pluralS}. Nothing was generated.`);
    onClose();
  };
  return (
    <div className="scrim" role="presentation">
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="scene-t" style={{ width: "min(820px, 94vw)" }}>
        <h2 id="scene-t">{tr("The director's scene notes")}</h2>
        <p className="muted small">{tr("Edit anything you like, tick the lines you want, then press Apply. Nothing is spoken or paid for until you make a take.")}</p>
        <label className="row small" style={{ margin: "8px 0" }}>
          <input
            type="checkbox"
            checked={keepMine}
            onChange={(e) => {
              setKeepMine(e.target.checked);
              setPicked(new Set(items.filter((i) => !(e.target.checked && mine(i.id))).map((i) => i.id)));
            }}
          />
          {tr("Leave lines where I already wrote a direction alone")}
        </label>
        <div className="stack" style={{ maxHeight: "52vh", overflow: "auto" }}>
          {items.map((i) => {
            const l = lineOf(i.id);
            const who = project!.characters.find((c) => c.id === l.characterId)?.name ?? "?";
            return (
              <div key={i.id} className="take" style={{ alignItems: "flex-start" }}>
                <input
                  type="checkbox"
                  aria-label={tr("Use the direction for {who}: {n}", { who: who, n: l.text.slice(0, 30) })}
                  checked={picked.has(i.id)}
                  onChange={(e) =>
                    setPicked((set) => {
                      const n = new Set(set);
                      if (e.target.checked) n.add(i.id);
                      else n.delete(i.id);
                      return n;
                    })
                  }
                  style={{ marginTop: 6 }}
                />
                <span style={{ flex: 1, minWidth: 0, display: "grid", gap: 6 }}>
                  <span>
                    <span className="speaker">{who}</span> <span className="muted small">{l.text.slice(0, 90)}</span>
                    {mine(i.id) && <span className="badge warn" style={{ marginLeft: 8 }}>{tr("already has a direction")}</span>}
                  </span>
                  <textarea rows={2} aria-label={tr("Direction for {who}", { who: who })} value={text[i.id] ?? ""} maxLength={300} onChange={(e) => setText((t) => ({ ...t, [i.id]: e.target.value }))} />
                </span>
              </div>
            );
          })}
        </div>
        <div className="row end" style={{ marginTop: 16 }}>
          <button onClick={onClose}>{tr("Cancel")}</button>
          <button className="primary" disabled={picked.size === 0} onClick={apply}>
            {tr("Apply to")}{" "}{picked.size}{" "}{tr("line")}{picked.size === 1 ? "" : pluralS}
          </button>
        </div>
      </div>
    </div>
  );
}

function DirectorReview({ result, onClose }: { result: DirectorResult; onClose: () => void }) {
  const { project, edit, toast } = useApp();
  const [keepMine, setKeepMine] = useState(true);
  const lineOf = (id: string) => project!.lines.find((l) => l.id === id)!;
  const defaults = (keep: boolean) => new Set(result.suggestions.filter((s) => !(keep && isDirected(lineOf(s.id).direction))).map((s) => s.id));
  const [picked, setPicked] = useState<Set<string>>(() => defaults(true));
  const [atmos, setAtmos] = useState(!!result.atmosphere && !project!.bed.prompt.trim());

  const apply = () => {
    edit((p) => ({
      ...p,
      lines: p.lines.map((l) => {
        const s = result.suggestions.find((x) => x.id === l.id);
        return s && picked.has(l.id) ? { ...l, direction: applySuggestion(l.direction, s) } : l;
      }),
      bed: atmos && result.atmosphere ? { ...p.bed, prompt: result.atmosphere } : p.bed,
    }));
    toast(`Applied to ${picked.size} line${picked.size === 1 ? "" : pluralS}. Nothing was generated.`);
    onClose();
  };

  return (
    <div className="scrim" role="presentation">
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="dir-t" style={{ width: "min(720px, 94vw)" }}>
        <h2 id="dir-t">{tr("The director's suggestions")}</h2>
        <p className="muted small">{tr("Tick the lines you want. Nothing changes until you press Apply, and nothing is spoken or paid for yet.")}</p>
        <label className="row small" style={{ margin: "8px 0" }}>
          <input
            type="checkbox"
            checked={keepMine}
            onChange={(e) => {
              setKeepMine(e.target.checked);
              setPicked(defaults(e.target.checked));
            }}
          />
          {tr("Leave lines I have already directed alone")}
        </label>
        <div className="stack" style={{ maxHeight: "50vh", overflow: "auto" }}>
          {result.suggestions.map((s) => {
            const l = lineOf(s.id);
            const who = project!.characters.find((c) => c.id === l.characterId)?.name ?? "?";
            return (
              <label key={s.id} className="take" style={{ alignItems: "flex-start" }}>
                <input
                  type="checkbox"
                  checked={picked.has(s.id)}
                  onChange={(e) =>
                    setPicked((set) => {
                      const n = new Set(set);
                      if (e.target.checked) n.add(s.id);
                      else n.delete(s.id);
                      return n;
                    })
                  }
                  style={{ marginTop: 4 }}
                />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="speaker">{who}</span> <span className="muted small">{l.text.slice(0, 80)}</span>
                  <br />
                  <span className="small">{describe(s)}</span>
                  {isDirected(l.direction) && (
                    <span className="badge warn" style={{ marginLeft: 8 }}>
                      {tr("already directed")}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
        {result.atmosphere && (
          <label className="row small" style={{ marginTop: 8 }}>
            <input type="checkbox" checked={atmos} onChange={(e) => setAtmos(e.target.checked)} />
            {tr("Use “")}{result.atmosphere}{tr("” as the atmosphere idea on the Export screen")}
          </label>
        )}
        <div className="row end" style={{ marginTop: 16 }}>
          <button onClick={onClose}>{tr("Cancel")}</button>
          <button className="primary" disabled={picked.size === 0 && !atmos} onClick={apply}>
            {tr("Apply to")}{" "}{picked.size}{" "}{tr("line")}{picked.size === 1 ? "" : pluralS}
          </button>
        </div>
      </div>
    </div>
  );
}

const QUICK_SOUNDS = ["laughs", "sighs", "gasps", "coughs"];
const HIST_KEY = "greenroom.directions";
const loadHistory = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(HIST_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 8) : [];
  } catch {
    return [];
  }
};
const saveHistory = (h: string[]) => {
  try {
    localStorage.setItem(HIST_KEY, JSON.stringify(h));
  } catch {
    /* private mode or blocked storage: history just is not kept */
  }
};

function LineCard({ line, index, character, voice, model, dict, patch, make, view, onDirector }: { view: PerformView; onDirector: () => void; line: Line; index: number; character?: Character; voice?: VoiceEntry; model: Model; dict: Pronunciation[]; patch: (fn: (l: Line) => Line) => void; make: (l: Line, n?: number, v?: VariationId[]) => Promise<boolean> }) {
  const { project, confirmSpend, toast, engines, priceLines, addLedger, library, edit, go: goTo, keys } = useApp();
  const casting = useCasting();
  const localDirector = useLocalDirectorReady();
  const [writing, setWriting] = useState(false);
  const [recent, setRecent] = useState<string[]>(loadHistory);
  const [busy, setBusy] = useState(false);
  const [soundOpen, setSoundOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editText, setEditText] = useState(false);
  const [revoice, setRevoice] = useState(false);
  const [ownAudio, setOwnAudio] = useState<"own" | "take" | null>(null);
  const [compare, setCompare] = useState(false);
  const [snd, setSnd] = useState({ prompt: "", placement: "after" as "before" | "after", seconds: 2, loop: false, promptInfluence: 0.3 });
  const d = line.direction;
  const note = d.note ?? "";
  const noTags = !!voice && !ENGINES[voice.provider].tags && voice.provider !== "inworld";
  const planned = voice ? plan(line, voice, model, dict, { inworldModel: engines.inworldModel }) : null;
  const sent = planned ? planned.text : line.text;
  const chosen = chosenTake(line);
  const label = (list: { tag: string; label: string }[], t: string) => list.find((x) => x.tag === t)?.label ?? t;
  const setDir = (fn: (x: typeof d) => typeof d) => patch((l) => ({ ...l, direction: fn(l.direction) }));
  const chip = (t: string, on: boolean, text: string, click: () => void, title?: string) => (
    <button key={t} className="chip" aria-pressed={on} title={title} onClick={click}>
      {text}
    </button>
  );
  const fineNames = [d.emotion ? label(EMOTIONS, d.emotion) : "", ...d.sounds.filter((t) => !QUICK_SOUNDS.includes(t)).map((t) => label(ALL_SOUND_TAGS, t)), Math.abs(d.speed - 1) > 0.001 ? `${d.speed.toFixed(2)}×` : "", (d.gain ?? 0) !== 0 ? `${(d.gain ?? 0) > 0 ? "+" : ""}${(d.gain ?? 0).toFixed(1)} dB` : ""].filter(Boolean).slice(0, 3);

  // Written direction reaches every engine that can act on words; the line below says honestly which this voice is.
  // Remake one phrase of a take that was made phrase by phrase. One request, confirmed first; the old take stays.
  const remake = async (t: Take, index: number) => {
    if (!voice) return;
    const ph = t.provenance?.parts?.[index];
    if (!ph) return;
    if (!ENGINES[voice.provider].local) {
      const price = priceLines([{ kind: "speech", engine: voice.provider, chars: ph.text.length }]);
      const ok = await confirmSpend({ title: tr("Remake phrase {n}?", { n: index + 1 }), lines: [`“${ph.text}”`, `About ${ph.text.length} characters, one request`, `Voice: ${voice.name}`, "The other phrases and your pauses are kept. The old take stays.", ...price.lines], warn: price.warn });
      if (!ok) return;
    }
    try {
      const nt = await remakeBeat(project!.id, line, t, index, voice, model, dict, qualityFormat(engines.quality), { inworldModel: engines.inworldModel, language: project?.characters.find((c) => c.id === line.characterId)?.language, casting: { character: character, library, context: { commercial: project?.commercial === true } } });
      patch((l) => ({ ...l, takes: [...l.takes, nt] }));
      addLedger({ kind: "speech", engine: ENGINES[voice.provider].label, chars: ph.text.length, items: [{ kind: "speech", engine: voice.provider, chars: ph.text.length }] });
      toast(`Remade phrase ${index + 1} as a new take. The old one is kept.`);
    } catch (e) {
      toast((e as Error).message, true);
    }
  };
  const makeRef = async (t: Take) => {
    if (!voice || !character) return;
    try {
      const buf = await takeBuffer(project!.id, t.id);
      const ref = makeReference({ takeId: t.id, lineId: line.id, at: new Date().toISOString(), text: line.text, seconds: t.seconds, sha256: t.provenance?.sha256 ?? null, voice, modelId: t.provenance?.modelId ?? null, samples: buf.getChannelData(0), rate: buf.sampleRate, words: wordCount(line.text) });
      edit((pr) => ({ ...pr, characters: pr.characters.map((c) => (c.id === character.id ? { ...c, dna: addReference(migrateDna(c.dna), ref) } : c)) }));
      toast(`Saved as an acting reference for ${character.name}: ${ref.stats.wordsPerSecond ? `${ref.stats.wordsPerSecond} words a second` : "pace not measured"}, ${ref.stats.pausesMs.length} pause${ref.stats.pausesMs.length === 1 ? "" : pluralS}. Open Match acting reference in the Director panel on another line.`);
    } catch (e) {
      toast((e as Error).message || "Could not measure that take.", true);
    }
  };
  const fitCut = noteFit(effectiveLine(line));
  const capable = library.filter((v) => actsOnWords(v.provider, engines.inworldModel));
  const reach = !voice || !note.trim() ? null : ENGINES[voice.provider].tags ? "ok" : voice.provider === "voicekiller" ? "ok" : voice.provider === "inworld" ? ((planned?.steering?.length ?? 0) > 0 ? "ok" : "inworld-flash") : "none";

  const writeIt = async () => {
    const local = engines.directorEngine === "local";
    const sys = writeDirectionSystem();
    const usr = writeDirectionUser(character?.name ?? "?", line.text, note);
    if (!local) {
      const price = priceLines([{ kind: "director" }]);
      const ok = await confirmSpend({ title: tr("Write this direction with AI?"), lines: [`Sends this one line and your idea (about ${sys.length + usr.length} characters) to ${directorLabel(engines)}`, "The result lands in the Direction box for you to edit. Nothing is spoken yet.", ...price.lines], warn: price.warn, skipKey: "write-direction" });
      if (!ok) return;
    }
    setWriting(true);
    try {
      const reply = local ? await api.directorLocalComplete(sys, usr) : await askCloud(engines, sys, usr);
      if (!local) addLedger({ kind: "director", engine: directorLabel(engines), chars: sys.length + usr.length, items: [{ kind: "director" }] });
      const out = cleanWritten(reply);
      if (!out) throw new Error("The director sent back nothing usable. Try again.");
      setDir((x) => ({ ...x, note: out }));
    } catch (e) {
      toast((e as Error).message, true);
    }
    setWriting(false);
  };

  const go = async (n: number) => {
    if (note.trim()) {
      const h = pushHistory(loadHistory(), note);
      saveHistory(h);
      setRecent(h);
    }
    setBusy(true);
    setMenuOpen(false);
    await make(line, n);
    setBusy(false);
  };

  const [busyCue, setBusyCue] = useState("");
  /** Makes the clip for one sound cue that came from the script. Paid engines ask first. */
  const makeCue = async (ev: SoundEvent) => {
    if (!project) return;
    const free = !!soundEngineOf(engines).free;
    if (!free) {
      const price = priceLines([{ kind: "sound", count: 1 }]);
      const ok = await confirmSpend({ title: tr("Make this sound?"), lines: [`"${ev.prompt}", about ${ev.seconds} seconds`, `Uses ${soundEngineOf(engines).label} credits`, ...price.lines], warn: price.warn, skipKey: "sound" });
      if (!ok) return;
    }
    setBusyCue(ev.id);
    try {
      const made = await renderCue(project.id, ev, engines);
      patch((l) => ({ ...l, events: l.events.map((x) => (x.id === ev.id ? made : x)) }));
      if (!free) addLedger({ kind: "sound", engine: soundEngineOf(engines).ledger, chars: ev.prompt.length, items: [{ kind: "sound", count: 1 }], note: ev.prompt.slice(0, 60) });
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusyCue("");
    }
  };

  const addSound = async () => {
    if (!project || !snd.prompt.trim()) return;
    const free = !!soundEngineOf(engines).free;
    const price = free ? { lines: [] as string[], warn: undefined } : priceLines([{ kind: "sound", count: 1 }]);
    if (!free) {
      const ok = await confirmSpend({ title: tr("Make a sound clip?"), lines: [`"${snd.prompt.trim()}", about ${snd.seconds} seconds`, `Uses ${soundEngineOf(engines).label} credits`, ...price.lines], warn: price.warn, skipKey: "sound" });
      if (!ok) return;
    }
    setBusy(true);
    try {
      const isEleven = soundEngineOf(engines).id === "elevenlabs";
      const options = isEleven ? { loop: snd.loop, promptInfluence: snd.promptInfluence, sfxModel: engines.elevenSfxModel ?? "eleven_text_to_sound_v3" } : {};
      const t = await makeSound(project.id, snd.prompt.trim(), snd.seconds, qualityFormat(engines.quality), soundEngineOf(engines).provider, options);
      if (!free) addLedger({ kind: "sound", engine: soundEngineOf(engines).ledger, chars: snd.prompt.trim().length, items: [{ kind: "sound", count: 1 }], note: snd.prompt.trim().slice(0, 60) });
      let qa: { peakDb: number; lufs: number | null; issues: string[] } | undefined;
      try {
        const b = await takeBuffer(project.id, t.id);
        const q = validateClip(Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)), b.sampleRate, { requestedSeconds: snd.seconds, kind: "sound" });
        qa = { peakDb: Number(q.peakDb.toFixed(1)), lufs: q.lufs === null ? null : Number(q.lufs.toFixed(1)), issues: q.issues.map((i) => i.text) };
      } catch {
        /* the checks are a bonus; the clip is kept either way */
      }
      patch((l) => ({ ...l, events: [...l.events, { id: "e-" + uid(), prompt: snd.prompt.trim(), placement: snd.placement, seconds: snd.seconds, loop: snd.loop, promptInfluence: snd.promptInfluence, model: options.sfxModel, take: { ...t, qa } }] }));
      setSnd({ ...snd, prompt: "" });
    } catch (e) {
      toast((e as Error).message, true);
    }
    setBusy(false);
  };

  return (
    <div className="linecard" id={`line-${line.id}`}>
      <div className="lc-portrait">
        <CharacterFace character={character} voice={voice} size={96} emotion={line.direction.emotion} />
        <strong className="speaker">{character?.name ?? "?"}</strong>
        <span className="muted small">{voice ? ENGINES[voice.provider].label : tr("No voice")}</span>
      </div>
      <div className="lc-head">
        <span className="muted num small">{index}</span>
        {character && library.length > 0 && (
          <select
            className="voice-switch"
            aria-label={tr("Voice and engine for {name}", { name: character.name })}
            value={voice?.id ?? ""}
            onChange={(e) => {
              if (e.target.value === "__more") return goTo("voices");
              if (e.target.value) void casting.assign(character.id, library.find((v) => v.id === e.target.value) ?? null);
            }}
          >
            {!voice && <option value="">{tr("Choose a voice…")}</option>}
            {ENGINE_ORDER.filter((en) => library.some((v) => v.provider === en)).map((en) => (
              <optgroup key={en} label={tr(ENGINES[en].label)}>
                {library.filter((v) => v.provider === en).map((v) => (
                  <option key={v.provider + v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </optgroup>
            ))}
            <option value="__more">{tr("More engines and voices…")}</option>
          </select>
        )}
        <span className="spacer" />
        <button className="sm ghost" aria-pressed={editText} onClick={() => setEditText(!editText)}>
          {editText ? tr("Done editing") : tr("Edit words")}
        </button>
      </div>

      {editText ? (
        <textarea aria-label={tr("Line {index} text", { index: index })} rows={2} value={line.text} onChange={(e) => patch((l) => ({ ...l, text: e.target.value }))} />
      ) : (
        <VisualLine label={tr("Line {index}: click between words to add a sound", { index: index })} text={line.text} onChange={(t) => patch((l) => ({ ...l, text: t }))} disabledNote={noTags ? `${ENGINES[voice!.provider].label} cannot make sounds. Pick an ElevenLabs voice, or add a sound clip below.` : undefined} />
      )}

      <div className="dir-box">
        <div className="dir-head">
          <label className="dir-label" htmlFor={`dir-${line.id}`}>
            {tr("Direction")}
          </label>
          {recent.length > 0 && (
            <select className="dir-recent" aria-label={tr("Reuse a recent direction")} value="" onChange={(e) => e.target.value && setDir((x) => ({ ...x, note: e.target.value }))}>
              <option value="">{tr("Recent…")}</option>
              {recent.map((r) => (
                <option key={r} value={r}>
                  {r.length > 60 ? r.slice(0, 57) + "…" : r}
                </option>
              ))}
            </select>
          )}
          <button className="sm ghost dir-ai" disabled={writing || !directorReady(engines, keys, localDirector)} onClick={() => void writeIt()} title={directorReady(engines, keys, localDirector) ? tr("Type a few words of an idea, then let the AI turn it into full direction") : engines.directorEngine === "local" ? tr("Install the local Director in Model Center first") : tr("Add your Kie key in Settings first")}>
            <Sparkle size={14} /> {writing ? tr("Writing…") : note.trim() ? tr("Expand with AI") : tr("Write it for me")}
          </button>
        </div>
        <textarea
          id={`dir-${line.id}`}
          className="dir-input"
          rows={2}
          maxLength={NOTE_MAX}
          placeholder={tr("Tell the voice how to play it, in your own words. For example: quietly furious, holding back tears, a long beat before the last word.")}
          value={note}
          onChange={(e) => setDir((x) => ({ ...x, note: e.target.value }))}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && voice && !busy) void go(1);
          }}
        />
        <details className="dir-foot quick-styles" open={STYLES.some((st) => hasStyle(note, st)) || d.sounds.some((t) => QUICK_SOUNDS.includes(t))}>
          <summary>{tr("Quick styles and sounds")}{(() => { const n = STYLES.filter((st) => hasStyle(note, st)).length + d.sounds.filter((t) => QUICK_SOUNDS.includes(t)).length; return n ? ` · ${n} on` : ""; })()}</summary>
          <span className="chips dir-quick" role="group" aria-label={tr("Quick styles")}>
            {STYLES.map((st) => chip(st.id, hasStyle(note, st), st.label, () => setDir((x) => ({ ...x, note: toggleStyle(x.note, st) })), st.sentence))}
            {QUICK_SOUNDS.map((t) => chip(t, d.sounds.includes(t), label(SOUNDS, t), () => setDir((x) => ({ ...x, sounds: toggleIn(x.sounds, t) }))))}
          </span>
        </details>
        {note.length > 300 && <span className="muted small num">{note.length}/{NOTE_MAX}</span>}
        {reach === "none" && (
          <p className="dir-reach warn small">
            {tr(ENGINES[voice!.provider].label)}{" "}{tr("cannot act on written direction.")}{" "}{capable.length > 0 ? tr("Voices in your library that can: {n}.", { n: capable.slice(0, 4).map((v) => v.name).join(", ") }) : tr("None of your library voices can: add an ElevenLabs, Inworld or VoiceKiller voice in Voices.")}{" "}{tr("Or use Re-voice a recording to perform it yourself.")}
          </p>
        )}
        {voice && ENGINES[voice.provider].tags && fitCut.sent < fitCut.total && <p className="dir-reach warn small" title={tr("A long direction in front of a few words can make a voice read it aloud or repeat the line. Write a shorter direction, or see exactly what is sent under Advanced.")}>{tr("Short line:")}{" "}{tr(ENGINES[voice.provider].label)}{" "}{tr("gets")}{" "}{fitCut.sent === 0 ? tr("none") : tr("{sent} of {total}", { sent: fitCut.sent, total: fitCut.total })}{" "}{tr("of your direction's sentences. Shorten the direction.")}</p>}
        {reach === "inworld-flash" && <p className="dir-reach warn small">{engines.inworldModel === "inworld-tts-2-flash" ? tr("Inworld TTS 2 Flash does not follow written direction. Switch to Inworld TTS 2 in Voices, or choose another voice.") : tr("Inworld could not use that direction.")}</p>}
        {voice?.provider === "inworld" && (planned?.notSent?.length ?? 0) > 0 && <p className="dir-reach warn small">{tr("Inworld will not get:")}{" "}{planned!.notSent!.join("; ")}.</p>}
        {noTags && vkUnsupported(line).length > 0 && <p className="dir-reach warn small">{tr(ENGINES[voice!.provider].label)}{" "}{tr("cannot make")}{" "}{vkUnsupported(line).join(", ")}{tr(". Add a sound clip instead.")}</p>}
        <ActingBrief line={line} voice={voice} inworldModel={engines.inworldModel} patch={patch} />
      </div>

      <div className="lc-quick">
        <div className="lc-tiles" role="group" aria-label={tr("What is set for this line")}>
          {summaryTiles(line, label).filter((t) => t.name !== "Delivery" && !/^none set$/i.test(t.value.trim())).map((t) => (
            <button key={t.name} className="lc-tile" onClick={() => onDirector()} title={tr("{name}: press to open the Director panel", { name: t.name })}>
              <span className="lt-name">{t.name}</span>
              <span className="lt-val">{t.value}</span>
            </button>
          ))}
        </div>
        <div className="lc-presets" aria-label={tr("Performance presets")}>
          <select aria-label={tr("Acting preset")} value="" onChange={(e) => { const pr = ACTING_PRESETS.find((x) => x.id === e.target.value); if (pr) patch((l) => ({ ...l, performance: applyActingPreset(l.performance, pr) })); }}>
            <option value="">{tr("Choose an acting preset…")}</option>
            {ACTING_PRESETS.map((pr) => (
              <option key={pr.id} value={pr.id}>{tr(pr.label)}</option>
            ))}
          </select>
          <label className="row small muted">{tr("Speed")}
            <input type="range" min={0.7} max={1.2} step={0.05} value={d.speed} aria-label={tr("Speed")} onChange={(e) => setDir((x) => ({ ...x, speed: Number(e.target.value) }))} />
            <span className="num">{d.speed.toFixed(2)}×</span>
          </label>
          <label className="row small muted">{tr("Level")}
            <input type="range" min={-18} max={9} step={0.5} value={d.gain ?? 0} aria-label={tr("Level in dB")} onChange={(e) => setDir((x) => ({ ...x, gain: Number(e.target.value) }))} onDoubleClick={() => setDir((x) => ({ ...x, gain: 0 }))} title={tr("Double-click to reset")} />
            <span className="num">{(d.gain ?? 0) > 0 ? "+" : ""}{(d.gain ?? 0).toFixed(1)}{" "}{tr("dB")}</span>
          </label>
        </div>
      </div>

      {view === "advanced" && <details className="finetune">
        <summary>{tr("Fine-tune")}{fineNames.length > 0 ? ` · ${fineNames.join(", ")}` : ""}</summary>
        <div className="stack">
          <select
            aria-label={tr("Start from a situation")}
            value=""
            onChange={(e) => {
              const p = PRESETS.find((x) => x.id === e.target.value);
              if (p) patch((l) => ({ ...l, direction: applyPreset(l.direction, p) }));
            }}
          >
            <option value="">{tr("Start from a situation…")}</option>
            {PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {tr(p.label)}
              </option>
            ))}
          </select>
          <span className="eyebrow">{tr("How it is said")}</span>
          <div className="chips" role="group" aria-label={tr("How it is said")}>
            {EMOTIONS.map((e) => chip(e.tag, d.emotion === e.tag, e.label, () => setDir((x) => ({ ...x, emotion: x.emotion === e.tag ? "" : e.tag })), e.verified ? "Heard and approved" : "Not yet listened to"))}
          </div>
          <span className="eyebrow">{tr("Sounds in the line")}</span>
          <div className="chips" role="group" aria-label={tr("Sounds in the line")}>
            {SOUNDS.map((s) => chip(s.tag, d.sounds.includes(s.tag), s.label, () => setDir((x) => ({ ...x, sounds: toggleIn(x.sounds, s.tag) })), noTags ? `${ENGINES[voice!.provider].label} cannot make this` : s.verified ? "Heard and approved" : "Not yet listened to"))}
          </div>
          <details className="more-sounds">
            <summary>{tr("More expressions")}{d.sounds.some((t) => MORE_SOUNDS.some((g) => g.sounds.some((x) => x.tag === t))) ? tr(" (some chosen)") : ""}</summary>
            {MORE_SOUNDS.map((g) => (
              <div key={g.name} className="stack-s">
                <span className="eyebrow">{g.name}</span>
                <div className="chips" role="group" aria-label={g.name}>
                  {g.sounds.map((s) => chip(s.tag, d.sounds.includes(s.tag), s.label, () => setDir((x) => ({ ...x, sounds: toggleIn(x.sounds, s.tag) })), noTags ? `${ENGINES[voice!.provider].label} cannot make this` : "Not yet listened to. Works on ElevenLabs v3 and v4."))}
                </div>
              </div>
            ))}
          </details>
          <div className="row wrap">
            <label className="row small muted">
              {tr("Speed")}
              <input type="range" min={0.7} max={1.2} step={0.05} value={d.speed} aria-label={tr("Speed")} onChange={(e) => setDir((x) => ({ ...x, speed: Number(e.target.value) }))} />
              <span className="num">{d.speed.toFixed(2)}×</span>
            </label>
            <label className="row small muted">
              {tr("Level")}
              <input type="range" min={-18} max={9} step={0.5} value={d.gain ?? 0} aria-label={tr("Level in dB")} onChange={(e) => setDir((x) => ({ ...x, gain: Number(e.target.value) }))} onDoubleClick={() => setDir((x) => ({ ...x, gain: 0 }))} title={tr("Double-click to reset")} />
              <span className="num">{(d.gain ?? 0) > 0 ? "+" : ""}{(d.gain ?? 0).toFixed(1)}{" "}{tr("dB")}</span>
            </label>
            <label className="row small muted" title={tr("Where the voice sits in the stereo mix. Applies to the mix and stems, not to the untouched line files.")}>
              {tr("Position")}
              <input type="range" min={-1} max={1} step={0.1} value={d.pan ?? 0} aria-label={tr("Stereo position")} onChange={(e) => setDir((x) => ({ ...x, pan: Number(e.target.value) || undefined }))} onDoubleClick={() => setDir((x) => ({ ...x, pan: undefined }))} />
              <span className="num">{(d.pan ?? 0) === 0 ? tr("centre") : (d.pan ?? 0) < 0 ? `${Math.round(-(d.pan ?? 0) * 100)}% left` : `${Math.round((d.pan ?? 0) * 100)}% right`}</span>
            </label>
            <label className="row small muted" title={tr("How far away the voice sounds: quieter and duller. Applies to the mix and stems.")}>
              {tr("Distance")}
              <input type="range" min={0} max={1} step={0.1} value={d.distance ?? 0} aria-label={tr("Distance")} onChange={(e) => setDir((x) => ({ ...x, distance: Number(e.target.value) || undefined }))} />
              <span className="num">{(d.distance ?? 0) === 0 ? tr("close") : `${Math.round((d.distance ?? 0) * 100)}% far`}</span>
            </label>
            <label className="row small muted">
              {tr("Pause after")}
              <input type="range" min={0} max={3} step={0.1} value={d.pauseAfter} aria-label={tr("Pause after")} onChange={(e) => setDir((x) => ({ ...x, pauseAfter: Number(e.target.value) }))} />
              <span className="num">{d.pauseAfter.toFixed(1)}s</span>
            </label>
          </div>
          <p className="sent" aria-label={tr("What is sent")}>
            {tr("Sent as:")}{" "}<b>{sent}</b>
          </p>
        </div>
      </details>}

      {view === "simple" && ((): boolean => { const pl = migratePerformance(line.performance); return (!!pl && !isDefaultPerformance(pl)) || hasBeats(line); })() && (
        <p className="dir-reach small">{tr("A performance plan or beats are set on this line and are used when you make a take")}{isAssembled(line) ? tr(" (as {n} separate requests)", { n: phrasesCount(line) }) : ""}{tr(". Choose Director to see or change them.")}</p>
      )}
      {voice && view !== "simple" && (
        <DirectorPanel
          line={line}
          patch={patch}
          engineLabel={ENGINES[voice.provider].label}
          isInworld={voice.provider === "inworld"}
          references={migrateDna(character?.dna)?.references ?? []}
          preferred={migrateDna(character?.dna)?.presets ?? []}
          actsOnWords={ENGINES[voice.provider].tags || voice.provider === "voicekiller" || (voice.provider === "inworld" && steers(engines.inworldModel))}
        />
      )}

      {compare && <TakeCompare projectId={project!.id} line={line} onClose={() => setCompare(false)} />}
      {line.takes.map((t, i) => (
        <TakeRow key={t.id} t={t} n={i + 1} lineId={line.id} projectId={project!.id} chosen={t.id === chosen?.id} choose={() => patch((l) => ({ ...l, chosen: t.id }))} reference={voice && character ? () => makeRef(t) : undefined} remake={voice ? (i) => remake(t, i) : undefined} />
      ))}
      {line.events.map((e) => (
        <div key={e.id} className="take">
          <PlayButton label={e.prompt.slice(0, 22)} get={() => takeUrl(project!.id, e.take!.id)} disabled={!e.take} />
          <span className="badge">{tr("sound")}{" "}{e.placement === "before" ? tr("before") : tr("after")}</span>
          {!e.take && <span className="muted small" title={e.prompt}>{e.prompt.slice(0, 48)}{e.prompt.length > 48 ? "…" : ""}</span>}
          {!e.take && (
            <button className="sm" disabled={busyCue === e.id} onClick={() => void makeCue(e)}>
              {busyCue === e.id ? tr("Making…") : tr("Make this sound")}
            </button>
          )}
          {(e.take?.qa?.issues.length ?? 0) > 0 && <span className="badge warn" title={e.take!.qa!.issues.join(" ")}>⚠ {e.take!.qa!.issues.length}{" "}{tr("to check")}</span>}
          {character && e.take && (
            <button
              className="sm ghost"
              title={tr("Keep this clip in {name}'s reactions so other lines can use it for free", { name: character.name })}
              disabled={migrateReactions(character.reactions).some((r) => r.take.id === e.take!.id)}
              onClick={() => {
                edit((pr) => ({ ...pr, characters: pr.characters.map((c) => (c.id === character.id ? { ...c, reactions: saveReaction(c.reactions, e) } : c)) }));
                toast(`Saved to ${character.name}'s reactions.`);
              }}
            >
              {migrateReactions(character.reactions).some((r) => r.take.id === e.take!.id) ? tr("In reactions") : tr("Save to reactions")}
            </button>
          )}
          <span className="spacer" />
          <button className="sm icon ghost" aria-label={tr("Remove sound {prompt}", { prompt: e.prompt })} onClick={() => patch((l) => ({ ...l, events: l.events.filter((x) => x.id !== e.id) }))}>
            <Trash size={14} />
          </button>
        </div>
      ))}

      <div className="lc-actions">
        <button className="primary" disabled={busy || !voice} onClick={() => void go(1)} title={voice ? tr("Ctrl+Enter in the direction box does the same") : tr("Choose a voice for this character first")}>
          {busy ? tr("Working…") : line.takes.length ? tr("Another take") : tr("Make a take")}
        </button>
        {line.takes.length >= 2 && (
          <button className="ghost" onClick={() => setCompare(true)} title={tr("Listen to two takes side by side with their waveforms and timing")}>
            {tr("Compare takes")}
          </button>
        )}
        <div className="more-wrap">
          <button className="ghost" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            {tr("More ▾")}
          </button>
          {menuOpen && (
            <div className="more-menu" role="menu" onMouseLeave={() => setMenuOpen(false)}>
              <button role="menuitem" disabled={busy || !voice} onClick={() => void go(3)}>
                {tr("Make 3 takes")}
              </button>
              <button
                role="menuitem"
                disabled={busy || !voice}
                title={tr("The same line four ways: natural, restrained, expressive and intense. Your chosen take is kept.")}
                onClick={() => {
                  setMenuOpen(false);
                  void make(line, 1, VARIATIONS.map((x) => x.id));
                }}
              >
                {tr("Make 4 interpretations")}
              </button>
              <button
                role="menuitem"
                disabled={busy || !voice}
                onClick={() => {
                  setMenuOpen(false);
                  setRevoice(true);
                }}
                title={tr("Perform the line yourself, then hear it in this character's voice")}
              >
                {tr("Re-voice a recording")}
              </button>
              <button
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setOwnAudio("own");
                }}
                title={tr("Record or choose your own audio for this line and use it as it is")}
              >
                {tr("Use my own audio…")}
              </button>
              <button
                role="menuitem"
                disabled={line.takes.length === 0}
                onClick={() => {
                  setMenuOpen(false);
                  setOwnAudio("take");
                }}
                title={tr("Add a laugh, sigh or gasp to this line's take, as a new take")}
              >
                {tr("Add an expression to this take…")}
              </button>
              <button
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setSoundOpen(true);
                }}
              >
                {tr("Add a sound clip")}
              </button>
            </div>
          )}
        </div>
      </div>
      {ownAudio && project && <OwnAudioDialog line={line} character={character} projectId={project.id} startWith={ownAudio} onClose={() => setOwnAudio(null)} onDone={(t) => patch((l) => ({ ...l, takes: [...l.takes, t], chosen: t.id }))} />}
      {revoice && voice && project && <ReVoiceDialog line={line} character={character} voice={voice} projectId={project.id} onClose={() => setRevoice(false)} onDone={(t) => patch((l) => ({ ...l, takes: [...l.takes, t], chosen: t.id }))} />}
      {soundOpen && (
        <div className="row wrap sound-form">
          <input type="text" aria-label={tr("Describe the sound")} placeholder={tr("A man grunting as he lifts a heavy box")} value={snd.prompt} onChange={(e) => setSnd({ ...snd, prompt: e.target.value })} style={{ flex: 1, minWidth: 200 }} />
          <select aria-label={tr("Where")} value={snd.placement} onChange={(e) => setSnd({ ...snd, placement: e.target.value as "before" | "after" })}>
            <option value="after">{tr("after the line")}</option>
            <option value="before">{tr("before the line")}</option>
          </select>
          <select aria-label={tr("Length")} value={snd.seconds} onChange={(e) => setSnd({ ...snd, seconds: Number(e.target.value) })}>
            {[1, 2, 3, 5, 8].map((s) => (
              <option key={s} value={s}>
                {s}s
              </option>
            ))}
          </select>
          {soundEngineOf(engines).id === "elevenlabs" && (
            <label className="row small muted">
              <input type="checkbox" checked={snd.loop} onChange={(e) => setSnd({ ...snd, loop: e.target.checked })} />{" "}{tr("Loop")}
            </label>
          )}
          {migrateReactions(character?.reactions).length > 0 && (
            <select
              aria-label={tr("Reuse a saved reaction")}
              value=""
              onChange={(e) => {
                const r = migrateReactions(character?.reactions).find((x) => x.id === e.target.value);
                if (r) {
                  patch((l) => ({ ...l, events: [...l.events, reuse(r, "e-" + uid(), snd.placement)] }));
                  toast(`Added ${r.prompt || "the saved clip"} from ${character?.name}'s reactions. Nothing was spent.`);
                }
              }}
            >
              <option value="">{tr("Reuse a saved reaction (free)…")}</option>
              {migrateReactions(character?.reactions).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.prompt.slice(0, 50) || r.id} · {r.take.seconds.toFixed(1)}s
                </option>
              ))}
            </select>
          )}
          <button className="sm primary" disabled={!snd.prompt.trim() || busy} onClick={() => void addSound()}>
            {tr("Make sound")}
          </button>
          <button className="sm ghost" onClick={() => setSoundOpen(false)}>
            {tr("Close")}
          </button>
        </div>
      )}
    </div>
  );
}

function TakeRow({ t, n, lineId, projectId, chosen, choose, reference, remake }: { t: Take; n: number; lineId: string; projectId: string; chosen: boolean; choose: () => void; reference?: () => Promise<void>; remake?: (i: number) => Promise<void> }) {
  const [info, setInfo] = useState(false);
  const [refBusy, setRefBusy] = useState(false);
  return (
    <div className="stack" style={{ gap: 4 }}>
      <div className={chosen ? "take chosen" : "take"}>
        <PlayButton label={tr("Take {n}", { n: n })} get={() => takeUrl(projectId, t.id)} />
        <span className="muted small num">{t.seconds.toFixed(1)}s</span>
        <span className="badge">{modelLabel(t.model)}</span>
        {(t.provenance?.check?.length ?? 0) > 0 && <span className="badge warn" title={t.provenance!.check!.join(" ")}>{tr("check by ear")}</span>}
        <button className="sm ghost" aria-expanded={info} onClick={() => setInfo(!info)} title={tr("Where this take came from")}>
          {tr("Details")}
        </button>
        {chosen && reference && (
          <button className="sm ghost" disabled={refBusy} title={tr("Measure this take (pace, pauses, level, pitch) and keep it as guidance for this character's other lines")} onClick={() => { setRefBusy(true); void reference().finally(() => setRefBusy(false)); }}>
            {refBusy ? tr("Measuring…") : tr("Use as acting reference")}
          </button>
        )}
        <span className="spacer" />
        <label className="row small">
          <input type="radio" name={`use-${lineId}`} checked={chosen} onChange={choose} />{" "}{tr("Use this one")}
        </label>
      </div>
      {info && (
        <div className="small muted" style={{ paddingLeft: 12 }}>
          <TakeFacts t={t} />
          {remake && (t.provenance?.parts?.length ?? 0) > 0 && (
            <div className="stack" style={{ gap: 4, marginTop: 6 }}>
              <span className="eyebrow">{tr("Phrases in this take")}</span>
              {t.provenance!.parts!.map((ph, i) => (
                <div key={i} className="row between wrap small">
                  <span>{i + 1}. “{ph.text}” <span className="muted">({ph.start.toFixed(2)}–{ph.end.toFixed(2)} s)</span></span>
                  <button className="sm ghost" onClick={() => void remake(i)}>{tr("Remake this phrase")}</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}


function TakeFacts({ t }: { t: Take }) {
  const p = t.provenance;
  return (
    <div className="stack" style={{ gap: 2, marginTop: 4 }}>
      <span>
        {tr("Made")}{" "}{t.at.slice(0, 19).replace("T", " ")}{" "}{tr("with")}{" "}{p ? ENGINES[p.engine].label : tr("an engine")} ({modelLabel(t.model)}{tr(") using the voice")}{" "}{p?.voiceName ?? t.voiceId}.
      </span>
      {(p?.note || p?.emotion || (p?.sounds?.length ?? 0) > 0) && <span>{tr("Direction:")}{" "}{[p?.emotion, ...(p?.sounds ?? []), p?.note ? `“${p.note}”` : ""].filter(Boolean).join(" · ")}</span>}
      {p?.convert && <span>{tr("Compared with the recording: length")}{" "}{p.convert.driftPercent > 0 ? "+" : ""}{p.convert.driftPercent}{tr("%, pauses")}{" "}{p.convert.pausesSource}{" "}{tr("to")}{" "}{p.convert.pausesResult}{p.convert.flags.length ? `. ${p.convert.flags.join(" ")}` : "."}</span>}
      {(p?.check?.length ?? 0) > 0 && <span className="warn">{tr("Worth a second listen:")}{" "}{p!.check!.join(" ")}</span>}
      {p?.assembled && <span>{tr("Made phrase by phrase: {assembled} requests, joined with the pauses you set. Listen to the joins.", { assembled: p.assembled })}</span>}
      {p?.variation && <span>{tr("Made as the {variation} interpretation.", { variation: p.variation })}</span>}
      {p?.quality && <span>{tr("Audio quality asked for: {quality}.", { quality: p.quality })}</span>}
      <span>
        {tr("Sent:")}{" "}<code>{t.sent}</code>
      </span>
      {p && (
        <span>
          {p.chars}{" "}{tr("characters, speed")}{" "}{p.speed.toFixed(2)}×, {p.pronunciations}{" "}{tr("pronunciation rule")}{p.pronunciations === 1 ? "" : pluralS}{tr(". Fingerprint")}{" "}<code>{shortHash(p.sha256)}</code>{" "}{tr("(Greenroom")}{" "}{p.appVersion}).
        </span>
      )}
      {!p && <span>{tr("This take was made before Greenroom recorded where takes come from.")}</span>}
    </div>
  );
}
