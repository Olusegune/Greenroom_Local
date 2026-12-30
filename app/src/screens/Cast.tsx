import { pluralS } from "../i18n";
import { t as tr } from "../i18n";
import { useCasting } from "../casting/useCasting";
import { mergePronunciations, parsePronunciationCsv, pronunciationsToCsv } from "../pronunciationCsv";
import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { CharacterProfile } from "./CharacterProfile";
import { CharacterFace } from "./AvatarBrowser";
import { appliedSummary, applyCast, castFrom, type SavedCast } from "../cast";
import { useApp } from "../ctx";
import { ENGINES, ENGINE_ORDER, type Engine } from "../engines";
import { Flag } from "../flags";
import { ChevronRight } from "../icons";
import { TILES, tileByName } from "../languages";
import { uid } from "../script";
import { Empty, Note, PlayButton } from "../ui";
import AutoCast from "./AutoCast";
import CastingPanel from "./CastingPanel";
import { useSample, voiceLine } from "../useSample";

export default function Cast() {
  const { project, edit, library, go } = useApp();
  const casting = useCasting();
  const sample = useSample();
  const [engine, setEngine] = useState<Engine | "all">("all");
  if (!project) return <section><h1>{tr("Cast")}</h1><Empty title={tr("Open a project first")} action={<button className="primary" onClick={() => go("home")}>{tr("Open Projects")}</button>}>{tr("Create or open a project, then assign voices to its characters here.")}</Empty></section>;

  const used = new Set(project.lines.map((l) => l.characterId));
  const cast = project.characters.filter((c) => used.has(c.id));
  const missing = cast.filter((c) => !c.voiceId || !library.some((v) => v.id === c.voiceId)).length;
  const present = ENGINE_ORDER.filter((e) => library.some((v) => v.provider === e));

  const patch = (id: string, p: Partial<(typeof project.characters)[number]>) => edit((pr) => ({ ...pr, characters: pr.characters.map((c) => (c.id === id ? { ...c, ...p } : c)) }));

  if (cast.length === 0) {
    return (
      <section>
        <h1>{tr("Cast")}</h1>
        <Empty
          title={tr("No characters yet")}
          action={
            <button className="primary" onClick={() => go("write")}>
              {tr("Write the script")}
            </button>
          }
        >
          {tr("Characters appear here as soon as your script has lines like ADA: Hello.")}
        </Empty>
      </section>
    );
  }

  return (
    <section>
      <div>
        <h1>{tr("Cast")}</h1>
        <p className="lede">{tr("Choose a voice for each character. The language is a reminder of how they speak: the voice you pick decides the accent and the engine.")}</p>
      </div>
      <AutoCast characters={cast} />
      {library.length === 0 && (
        <Note kind="warn">
          {tr("Your voice library is empty.")}{" "}
          <button className="sm" onClick={() => go("voices")}>
            {tr("Find or make a voice")}
          </button>
        </Note>
      )}
      {present.length > 1 && (
        <div className="row wrap">
          <span className="muted small">{tr("Choose from")}</span>
          <span className="chips" role="group" aria-label={tr("Engine")}>
            <button className="chip" aria-pressed={engine === "all"} onClick={() => setEngine("all")}>
              {tr("All engines")}
            </button>
            {present.map((e) => (
              <button key={e} className="chip" aria-pressed={engine === e} onClick={() => setEngine(e)}>
                {tr(ENGINES[e].label)}
              </button>
            ))}
          </span>
        </div>
      )}
      <div className="grid cast-grid">
        {cast.map((c) => {
          const voice = library.find((v) => v.id === c.voiceId);
          const first = project.lines.find((l) => l.characterId === c.id);
          const options = library.filter((v) => engine === "all" || v.provider === engine || v.id === c.voiceId);
          const tile = tileByName(c.language);
          return (
            <div key={c.id} className={voice ? "card voice-card lit" : "card voice-card"}>
              <div className="row between">
                <span className="row">
                  <CharacterFace character={c} voice={voice} size={44} />
                  <h2 className="speaker">{c.name}</h2>
                </span>
                <span className={voice ? "badge ok" : "badge warn"}>{voice ? ENGINES[voice.provider].label : tr("No voice yet")}</span>
              </div>
              <label className="field">
                {tr("Voice")}
                <select value={c.voiceId ?? ""} onChange={(e) => void casting.assign(c.id, library.find((v) => v.id === e.target.value) ?? null)}>
                  <option value="">{tr("Choose a voice…")}</option>
                  {options.map((v) => (
                    <option key={v.provider + v.id} value={v.id}>
                      {v.name} {voiceLine(v) ? `(${voiceLine(v)})` : ""} · {tr(ENGINES[v.provider].label)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                {tr("Language they speak")}
                <span className="row">
                  {tile ? <Flag cc={tile.cc} /> : <span className="flag-ph" style={{ width: 22, height: 16 }} />}
                  <select value={c.language} onChange={(e) => patch(c.id, { language: e.target.value })} style={{ flex: 1 }}>
                    {!TILES.some((t) => t.name === c.language) && <option value={c.language}>{c.language}</option>}
                    {TILES.map((t) => (
                      <option key={t.id} value={t.name}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </span>
              </label>
              <CastingPanel character={c} />
              <CharacterProfile character={c} voice={voice} save={(dna) => patch(c.id, { dna })} />
              {voice && first && <PlayButton label={tr("Hear {name}'s first line", { name: c.name })} get={() => sample(voice, first.text.replace(/\[[^\]]*\]/g, "").trim() || first.text)} />}
            </div>
          );
        })}
      </div>
      <SavedCasts />
      <Pronunciations />
      <div className="row">
        {missing > 0 ? <span className="muted">{missing}{" "}{tr("character")}{missing === 1 ? "" : pluralS}{" "}{tr("still need a voice.")}</span> : <span className="ok-text">{tr("Everyone has a voice.")}</span>}
        <span className="spacer" />
        <button className="primary" onClick={() => go("perform")} disabled={missing > 0}>
          {tr("Direct the performance")}{" "}<ChevronRight size={16} />
        </button>
      </div>
    </section>
  );
}

/** Voices for named characters, kept for reuse in other projects: a series keeps its cast. */
function SavedCasts() {
  const { project, edit, library, toast } = useApp();
  const [casts, setCasts] = useState<SavedCast[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState("");
  const [sure, setSure] = useState<string | null>(null);
  useEffect(() => void api.castsLoad().then((c) => (setCasts(c), setLoaded(true))).catch(() => setLoaded(true)), []);
  if (!project) return null;

  const persist = (next: SavedCast[]) => {
    setCasts(next);
    api.castsSave(next).catch((e: Error) => toast(e.message, true));
  };
  const current = castFrom(project, library, name || project.name, "x", "");
  const save = () => {
    const c = castFrom(project, library, name || project.name, "cast-" + uid(), new Date().toISOString());
    if (c.members.length === 0) return toast("Give at least one character a voice first.", true);
    // The same name replaces the earlier cast, so a series can keep one up to date.
    const old = casts.find((x) => x.name.toLowerCase() === c.name.toLowerCase());
    persist([{ ...c, id: old?.id ?? c.id }, ...casts.filter((x) => x !== old)]);
    setName("");
    toast(old ? `Updated the cast "${c.name}".` : `Saved the cast "${c.name}".`);
  };
  const use = (c: SavedCast) => {
    const r = applyCast(project, c, library);
    if (r.applied.length) edit((p) => ({ ...p, characters: r.characters }));
    toast(appliedSummary(r), r.applied.length === 0);
  };

  return (
    <div className="card stack">
      <h2>{tr("Saved casts")}</h2>
      <p className="muted small">{tr("Keep who speaks with which voice, then use it in another project: characters are matched by name. Nothing is generated, so using a cast costs nothing.")}</p>
      <div className="row wrap">
        <input type="text" aria-label={tr("Name for this cast")} placeholder={project.name} value={name} onChange={(e) => setName(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
        <button onClick={save} disabled={current.members.length === 0}>
          {tr("Save this cast")}
        </button>
      </div>
      {current.members.length === 0 && <p className="muted small">{tr("Choose a voice for at least one character above, then you can save the cast.")}</p>}
      {loaded && casts.length === 0 && <p className="muted small">{tr("No saved casts yet.")}</p>}
      {casts.map((c) => {
        const preview = applyCast(project, c, library);
        return (
          <div key={c.id} className="row between wrap" style={{ borderTop: "1px solid var(--line)", paddingTop: 8 }}>
            <div>
              <strong>{c.name}</strong>
              <div className="muted small">{c.members.map((m) => `${m.name}: ${m.voiceName}`).join(" · ")}</div>
              <div className="muted small">{preview.applied.length > 0 ? tr("Fits {n} here.", { n: preview.applied.join(", ") }) : tr("No character here has these names.")}</div>
            </div>
            <div className="row">
              <button className="sm primary" onClick={() => use(c)} disabled={preview.applied.length === 0}>
                {tr("Use in this project")}
              </button>
              {sure === c.id ? (
                <button className="sm danger" onClick={() => (persist(casts.filter((x) => x.id !== c.id)), setSure(null))}>
                  {tr("Really delete")}
                </button>
              ) : (
                <button className="sm ghost" aria-label={tr("Delete the cast {name}", { name: c.name })} onClick={() => setSure(c.id)}>
                  {tr("Delete")}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Names and words that voices get wrong. The swap is made only in what is sent, so the script and the line text stay as written. */
function Pronunciations() {
  const { project, edit, toast } = useApp();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  if (!project) return null;
  const rules = project.pronunciations ?? [];
  const importCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 1_000_000) { toast("That file is too large for a pronunciation list.", true); return; }
    const parsed = parsePronunciationCsv(await file.text());
    if (parsed.rules.length === 0) { toast("No rows found. Use two columns: written, spoken.", true); return; }
    edit((p) => ({ ...p, pronunciations: mergePronunciations(p.pronunciations ?? [], parsed.rules) }));
    toast(`${parsed.rules.length} pronunciations imported${parsed.skipped ? `, ${parsed.skipped} rows skipped` : ""}${parsed.truncated ? ", list was cut at 2000" : ""}.`);
  };
  const exportCsv = () => {
    const url = URL.createObjectURL(new Blob([pronunciationsToCsv(rules)], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url; a.download = "pronunciations.csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const add = () => {
    if (!from.trim() || !to.trim()) return;
    edit((p) => ({ ...p, pronunciations: [...(p.pronunciations ?? []).filter((r) => r.from.toLowerCase() !== from.trim().toLowerCase()), { from: from.trim(), to: to.trim() }] }));
    setFrom("");
    setTo("");
  };
  return (
    <div className="card stack">
      <h2>{tr("Pronunciation")}</h2>
      <p className="muted small">{tr("If a voice says a name wrong, write how it should sound, for example Tunde becomes Toon-day. Only what is sent to the voice changes. Takes you already made keep their old sound, so make new ones.")}</p>
      {rules.map((r) => (
        <div key={r.from} className="row between">
          <span>
            <code>{r.from}</code> → <code>{r.to}</code>
          </span>
          <button className="sm ghost" aria-label={tr("Remove {from}", { from: r.from })} onClick={() => edit((p) => ({ ...p, pronunciations: (p.pronunciations ?? []).filter((x) => x.from !== r.from) }))}>
            {tr("Remove")}
          </button>
        </div>
      ))}
      <div className="row wrap">
        <button className="sm" onClick={() => fileRef.current?.click()}>{tr("Import CSV")}</button>
        <input ref={fileRef} type="file" accept=".csv,.txt,text/csv,text/plain" aria-label={tr("Import pronunciations from CSV")} style={{ display: "none" }} onChange={(e) => void importCsv(e)} />
        <button className="sm" disabled={rules.length === 0} onClick={exportCsv}>{tr("Export CSV")}</button>
        <span className="muted small">{tr("Two columns: written, spoken. Existing words are replaced.")}</span>
      </div>
      <div className="row wrap">
        <input type="text" aria-label={tr("Written as")} placeholder={tr("Written as: Tunde")} value={from} onChange={(e) => setFrom(e.target.value)} />
        <input type="text" aria-label={tr("Spoken as")} placeholder={tr("Spoken as: Toon-day")} value={to} onChange={(e) => setTo(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
        <button disabled={!from.trim() || !to.trim()} onClick={add}>
          {tr("Add")}
        </button>
      </div>
    </div>
  );
}
