import { LanguagePicker } from "../LanguagePicker";
import { t as tr } from "../i18n";
import { useEffect, useState } from "react";
import { api, type ProjectInfo } from "../api";
import { Cover } from "../avatar";
import { CardArt } from "../cardArt";
import { useApp } from "../ctx";
import { Plus } from "../icons";
import { GROUP_LABEL, TEMPLATES, templateImage, type TemplateGroup } from "../templates";

export default function Home() {
  const { openProject, createProject, keys, go } = useApp();
  const [list, setList] = useState<ProjectInfo[] | null>(null);
  const [name, setName] = useState("");
  useEffect(() => void api.projectList().then(setList).catch(() => setList([])), []);
  const noKeys = !keys.elevenlabs && !keys.voicekiller && !keys.kie && !keys.inworld;

  return (
    <section>
      <div className="row" style={{ justifyContent: "flex-end" }}><LanguagePicker /></div>
      <div>
        <h1>{tr("Your projects")}</h1>
        <p className="lede">{tr("Write a scene, give each character a voice, direct how they sound, and export the finished audio.")}</p>
      </div>
      {noKeys && (
        <div className="note warn">
          <div>
            {tr("Set up a local voice, or connect a cloud engine in Settings.")}{" "}
            <button className="sm" onClick={() => go("voices")}>
              {tr("Explore voices")}
            </button>
          </div>
        </div>
      )}
      <form
        className="card row"
        onSubmit={(e) => {
          e.preventDefault();
          void createProject(name);
        }}
      >
        <input type="text" aria-label={tr("New project name")} placeholder={tr("Name your project, for example Late Delivery")} value={name} onChange={(e) => setName(e.target.value)} style={{ flex: 1 }} />
        <button className="primary" type="submit">
          <Plus size={16} />{" "}{tr("New project")}
        </button>
      </form>
      <div className="templates">
        {(["story", "content"] as TemplateGroup[]).map((g) => (
          <div key={g}>
            <h2>{tr(GROUP_LABEL[g])}</h2>
            <div className="template-grid" role="list" aria-label={tr(GROUP_LABEL[g])}>
              {TEMPLATES.filter((t) => t.group === g).map((t) => (
                <button key={t.id} role="listitem" className="card template-card" onClick={() => void createProject(name.trim() || tr(t.title), t.script)}>
                  <TemplateArt id={t.id} group={t.group} />
                  <strong>{tr(t.title)}</strong>
                  <span className="muted small">{tr(t.tagline)}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {list === null ? (
        <p className="muted">{tr("Loading…")}</p>
      ) : list.length === 0 ? (
        <div className="hero">
          <div className="hero-art" aria-hidden="true">
            {[5, 9, 14, 8, 17, 11, 6, 13, 9, 4].map((h, i) => (
              <i key={i} style={{ height: h * 4, animationDelay: `${i * 90}ms` }} />
            ))}
          </div>
          <h2>{tr("Start your first scene")}</h2>
          <p className="muted">{tr("Name a project above. Project files are saved on this computer in Documents\\Greenroom Local.")}</p>
          <ol className="steps">
            <li>
              <b>{tr("Write")}</b>{" "}{tr("the lines")}
            </li>
            <li>
              <b>{tr("Cast")}</b>{" "}{tr("a voice for each character")}
            </li>
            <li>
              <b>{tr("Direct")}</b>{" "}{tr("how they sound")}
            </li>
            <li>
              <b>{tr("Export")}</b>{" "}{tr("for your editor")}
            </li>
          </ol>
        </div>
      ) : (
        <div className="grid">
          {list.map((p) => (
            <button key={p.id} className="card project-card" onClick={() => void openProject(p.id)}>
              <Cover seed={p.id + p.name} size={56} />
              <span className="pc-text">
                <h2>{p.name}</h2>
                <span className="muted small">{p.updatedAt ? "Edited " + new Date(p.updatedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : ""}</span>
              </span>
              <span className="project-open">{tr("Continue →")}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/** A picture when one has been added to public/templates, otherwise the generated badge. */
function TemplateArt({ id, group }: { id: string; group: "story" | "content" }) {
  const [missing, setMissing] = useState(false);
  return (
    <span className="tpl-art">
      {missing ? <CardArt seed={"tpl-" + id} kind={group === "story" ? "story" : "content"} label={group === "story" ? tr("Story") : tr("Content")} /> : <img className="template-art" src={templateImage(id)} alt="" loading="lazy" onError={() => setMissing(true)} />}
    </span>
  );
}
