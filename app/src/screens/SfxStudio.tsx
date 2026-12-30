import { t as tr } from "../i18n";
import { t } from "../i18n";
import { useMemo, useState } from "react";
import { useApp } from "../ctx";
import { qualityFormat, soundEngineOf, soundReady } from "../engines";
import { useLocalSfxReady } from "../localSfx";
import { makeSound } from "../generate";
import { takeUrl } from "../media";
import { uid } from "../script";
import { Empty, PlayButton, useBusy } from "../ui";

const IDEAS = [
  ["Foley", "Heavy canvas bag placed on a wooden floor, close microphone"],
  ["Character", "A tired person grunts softly while lifting a heavy box"],
  ["Place", "Rain against a quiet apartment window at night, distant traffic"],
  ["Transition", "Short futuristic interface sweep, warm and optimistic"],
  ["Impact", "Wooden door closes with a soft latch in a quiet hallway"],
  ["World", "Busy Lagos street market ambience, voices distant, no music"],
] as const;

export default function SfxStudio() {
  const { project, engines, keys, confirmSpend, priceLines, addLedger, edit, go, toast } = useApp();
  const [prompt, setPrompt] = useState<string>(IDEAS[0][1]);
  const [lineId, setLineId] = useState("");
  const [placement, setPlacement] = useState<"before" | "after">("after");
  const [seconds, setSeconds] = useState(3);
  const [loop, setLoop] = useState(false);
  const [influence, setInfluence] = useState(0.3);
  const [last, setLast] = useState<{ id: string; prompt: string } | null>(null);
  const { busy, run } = useBusy();
  const localSfx = useLocalSfxReady();
  const engine = soundEngineOf(engines);
  const free = !!engine.free;
  const durations = [1, 2, 3, 5, 8, 15, 30].filter((s) => s <= (engine.maxSeconds ?? 30)).concat(engine.maxSeconds && ![1, 2, 3, 5, 8].includes(engine.maxSeconds) ? [engine.maxSeconds] : []);
  const target = useMemo(() => project?.lines.find((line) => line.id === lineId) ?? project?.lines[0], [project, lineId]);
  const eleven = engine.id === "elevenlabs";

  if (!project) return <section className="sfx-page"><Empty title={t("Open a project to build a sound world")} action={<button className="primary" onClick={() => go("home")}>{t("Open a project")}</button>}>{t("SFX Studio keeps each effect on the exact line where it belongs.")}</Empty></section>;

  const generate = async () => {
    if (!prompt.trim() || !target) return;
    const price = free ? { lines: [] as string[], warn: undefined } : priceLines([{ kind: "sound", count: 1 }]);
    const model = engines.elevenSfxModel ?? "eleven_text_to_sound_v3";
    // Sounds made on this computer cost nothing, so there is nothing to confirm.
    if (!free) {
      const ok = await confirmSpend({
        title: t("Generate this sound effect?"),
        lines: [
          `“${prompt.trim()}” · ${seconds} seconds${loop ? " · looped" : ""}`,
          eleven ? `ElevenLabs Sound Effects ${model.endsWith("v3") ? "v3" : "v2"}` : engine.label,
          target ? `Placed ${placement} ${target.characterId ? "the selected script line" : "a script line"}` : "",
          ...price.lines,
        ].filter(Boolean),
        warn: price.warn,
        skipKey: "sound",
      });
      if (!ok) return;

    }
    await run(async () => {
      try {
        const options = eleven ? { loop, promptInfluence: influence, sfxModel: model } : {};
        const take = await makeSound(project.id, prompt.trim(), seconds, qualityFormat(engines.quality), engine.provider, options);
        const event = { id: "e-" + uid(), prompt: prompt.trim(), placement, seconds, loop, promptInfluence: influence, model: options.sfxModel, take };
        edit((p) => ({ ...p, lines: p.lines.map((line) => line.id === target.id ? { ...line, events: [...line.events, event] } : line) }), "~sfx");
        if (!free) addLedger({ kind: "sound", engine: engine.ledger, chars: prompt.trim().length, items: [{ kind: "sound", count: 1 }], note: prompt.trim().slice(0, 60) });
        setLast({ id: take.id, prompt: prompt.trim() });
        toast("Sound effect added to the timeline.");
      } catch (error) { toast((error as Error).message, true); }
    });
  };

  return <section className="sfx-page">
    <header className="sfx-hero">
      <div><span className="eyebrow">{t("SOUND DESIGN, PLACED")}</span><h1>{t("SFX Studio")}</h1><p className="lede">{t("Turn a direction into a usable effect, audition it, then place it beside the exact line in your script.")}</p></div>
      <div className="sfx-orbit" aria-hidden="true"><i /><i /><i /><i /><span>{t("SFX")}</span></div>
    </header>
    <div className="sfx-engine-line"><span className="status-dot" /> <strong>{tr(engine.label)}</strong><span className="muted small">{eleven ? t("Sound Effects {n}", { n: engines.elevenSfxModel === "eleven_text_to_sound_v2" ? "v2 fallback" : "v3" }) : t("Selected in Engines")}</span>{!soundReady(engine, keys, localSfx) && (engine.key === "local" ? <button className="sm" onClick={() => go("models")}>{t("Install")}</button> : <button className="sm" onClick={() => go("settings")}>{t("Add key")}</button>)}</div>
    <div className="sfx-layout">
      <div className="sfx-console card">
        <div className="sfx-console-head"><div><span className="eyebrow">{t("CREATE")}</span><h2>{t("Describe the moment")}</h2></div>{last && <PlayButton label={t("Play {prompt}", { prompt: last.prompt })} get={() => takeUrl(project.id, last.id)} />}</div>
        <textarea aria-label={t("Sound effect description")} rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={t("Describe a sound, the material, distance and mood…")} />
        <div className="sfx-templates" aria-label={t("Sound starting points")}>{IDEAS.map(([title, idea]) => <button key={title} className={prompt === idea ? "on" : ""} onClick={() => setPrompt(idea)}><b>{title}</b><span>{idea}</span></button>)}</div>
        <div className="sfx-controls">
          <label className="field">{t("Place on line")}<select value={target?.id ?? ""} onChange={(e) => setLineId(e.target.value)}>{project.lines.map((line, index) => <option key={line.id} value={line.id}>{t("Line")}{" "}{index + 1}: {line.text.slice(0, 42)}{line.text.length > 42 ? "…" : ""}</option>)}</select></label>
          <label className="field">{t("Timing")}<select value={placement} onChange={(e) => setPlacement(e.target.value as "before" | "after")}><option value="after">{t("After dialogue")}</option><option value="before">{t("Before dialogue")}</option></select></label>
          <label className="field">{t("Duration")}<select value={seconds} onChange={(e) => setSeconds(Number(e.target.value))}>{durations.map((s) => <option key={s} value={s}>{t("{s} seconds", { s: s })}</option>)}</select></label>
        </div>
        {eleven && <div className="sfx-advanced"><label className="row small"><input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />{" "}{t("Seamless loop")}</label><label className="influence">{t("Prompt influence")}{" "}<input type="range" min={0} max={1} step={0.05} value={influence} onChange={(e) => setInfluence(Number(e.target.value))} /><span>{Math.round(influence * 100)}%</span></label></div>}
        <div className="sfx-submit"><div className="muted small">{eleven ? t("v3 follows your direction more closely at higher influence.") : t("Switch to ElevenLabs in Engines to use v3 controls.")}</div><button className="primary" disabled={!prompt.trim() || !target || busy || !soundReady(engine, keys, localSfx)} onClick={() => void generate()}>{busy ? t("Generating…") : t("Generate & place")}</button></div>
      </div>
      <aside className="sfx-side"><div className="card sfx-story"><span className="eyebrow">{t("THE DIRECTOR'S EAR")}</span><h2>{t("Make the invisible felt")}</h2><p>{t("For believable foley, name the object, material, distance, pace and emotional energy. “Heavy canvas bag, close mic” is more useful than “bag sound.”")}</p><div className="sfx-quote">{t("“A shaky breath after carrying something too heavy.”")}</div></div><div className="card sfx-tip"><strong>{t("Saved with your project")}</strong><p className="muted small">{t("The prompt, duration, model and placement remain attached to the line for future edits and export.")}</p></div></aside>
    </div>
  </section>;
}
