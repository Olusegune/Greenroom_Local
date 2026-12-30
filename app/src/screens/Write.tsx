import { t as tr } from "../i18n";
import { pluralS } from "../i18n";
import { t } from "../i18n";
import { useCasting } from "../casting/useCasting";
import { CharacterFace } from "./AvatarBrowser";
import { useState } from "react";
import { useApp } from "../ctx";
import { ENGINES } from "../engines";
import { ChevronRight } from "../icons";
import { NARRATOR, parseScript, SAMPLE_SCRIPT } from "../script";
import { Empty } from "../ui";
import { voiceLine } from "../useSample";
import DesignCharacterVoice from "./DesignCharacterVoice";
import { CharacterLooks } from "./CharacterLooks";
import { ScriptImporter } from "./ScriptImporter";

export default function Write() {
  const { project, edit, go, library } = useApp();
  const [designFor, setDesignFor] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  if (!project) return null;

  const set = (script: string) =>
    edit((p) => {
      const parsed = parseScript(script, p.characters, p.lines);
      return { ...p, script, ...parsed };
    });

  const used = new Set(project.lines.map((l) => l.characterId));
  const cast = project.characters.filter((c) => used.has(c.id));
  const counts = new Map<string, number>();
  project.lines.forEach((l) => counts.set(l.characterId, (counts.get(l.characterId) ?? 0) + 1));
  const onlyNarrator = cast.length === 1 && cast[0]!.name === NARRATOR;
  const ready = project.lines.length > 0;
  const voiceless = cast.filter((c) => !library.some((v) => v.id === c.voiceId)).length;
  const casting = useCasting();
  const patch = (id: string, voiceId: string) => void casting.assign(id, library.find((v) => v.id === voiceId) ?? null);

  return (
    <section>
      <div>
        <h1>{t("Script")}</h1>
        <p className="lede">{t("Type what is said, in any language. For one voice, just write the words. For a conversation, start each line with the speaker.")}</p>
        <div className="chips" aria-label={t("Ways to write a line")}>
          <span className="syntax"><code>ADA: Hello there.</code>{" "}{t("a speaker")}</span>
          <span className="syntax"><code>ADA (whispering): Keep quiet.</code>{" "}{t("a direction")}</span>
          <span className="syntax"><code># Title</code>{" "}{t("a new scene")}</span>
        </div>
      </div>
      <div className="row top" style={{ gap: 24 }}>
        <div style={{ flex: 1, minWidth: 0 }} className="stack">
          <textarea className="script-area" aria-label={t("Script")} spellCheck={false} value={project.script} onChange={(e) => set(e.target.value)} placeholder={t("Just type a line, or:\n\n# Scene 1\nADA: Hello there.\nTUNDE (laughing): Hello yourself!")} />
          <div className="row wrap">
            <button className="sm primary" onClick={() => setImporting(true)}>
              {t("Import a script…")}
            </button>
            <button className="sm" onClick={() => set(SAMPLE_SCRIPT)} disabled={project.script.trim().length > 0}>
              {t("Insert a sample scene")}
            </button>
            <span className="muted small">{t("Saved automatically.")}</span>
            <span className="spacer" />
            <button className="primary" disabled={!ready} onClick={() => go(voiceless > 0 ? "cast" : "perform")}>
              {voiceless > 0 ? t("Done, choose voices") : t("Done, direct the performance")} <ChevronRight size={16} />
            </button>
          </div>
        </div>
        <aside className="card stack" style={{ width: 300 }} aria-label={t("What Greenroom found")}>
          <h3>{t("Found in your script")}</h3>
          {!ready ? (
            <Empty title={t("No lines yet")}>{t("Type anything. Plain words become one narrator's lines.")}</Empty>
          ) : (
            <>
              <p className="num">
                {project.scenes.length}{" "}{t("scene")}{project.scenes.length === 1 ? "" : pluralS}, {project.lines.length}{" "}{t("line")}{project.lines.length === 1 ? "" : pluralS}
              </p>
              {onlyNarrator && <p className="muted small">{t("No speaker names found, so this is read by one narrator. Start lines with a name and a colon to add characters.")}</p>}
              {cast.map((c) => (
                <div key={c.id} className="field">
                  <span className="row between">
                    <span className="row">
                      <CharacterFace character={c} voice={library.find((v) => v.id === c.voiceId)} size={34} editable={false} />
                      <span className="speaker">{c.name}</span>
                    </span>
                    <span className="muted small">{counts.get(c.id)}{" "}{t("line")}{counts.get(c.id) === 1 ? "" : pluralS}</span>
                  </span>
                  <select value={library.some((v) => v.id === c.voiceId) ? c.voiceId : ""} onChange={(e) => patch(c.id, e.target.value)} aria-label={t("Voice for {name}", { name: c.name })}>
                    <option value="">{library.length ? t("Choose a voice…") : t("No voices yet")}</option>
                    {library.map((v) => (
                      <option key={v.provider + v.id} value={v.id}>
                        {v.name} {voiceLine(v) ? `(${voiceLine(v)})` : ""} · {tr(ENGINES[v.provider].label)}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="sm ghost" onClick={() => setDesignFor(c.id)} aria-label={t("Design a voice for {name}", { name: c.name })}>{t("Design a voice for {name}", { name: c.name })}</button>
                  <details>
                    <summary className="small">{t("Who is {name}? (picture and casting)", { name: c.name })}</summary>
                    <CharacterLooks name={c.name} about={c.about} look={c.look} onChange={(q) => edit((p) => ({ ...p, characters: p.characters.map((x) => (x.id === c.id ? { ...x, ...("about" in q ? { about: q.about } : {}), ...("look" in q ? { look: q.look } : {}) } : x)) }))} />
                  </details>
                </div>
              ))}
              {library.length === 0 && (
                <button onClick={() => go("voices")}>{t("Find a voice first")}</button>
              )}
            </>
          )}
        </aside>
      </div>
      {designFor && (() => {
        const c = project.characters.find((x) => x.id === designFor);
        return c ? <DesignCharacterVoice character={c} lines={project.lines.filter((l) => l.characterId === c.id)} onClose={() => setDesignFor(null)} onUse={(id) => patch(c.id, id)} /> : null;
      })()}
      {importing && <ScriptImporter onClose={() => setImporting(false)} />}
    </section>
  );
}
