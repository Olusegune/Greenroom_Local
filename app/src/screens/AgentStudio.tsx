import { t as tr } from "../i18n";
import { pluralS } from "../i18n";
import { t } from "../i18n";
import { useMemo, useRef, useState } from "react";
import { useApp } from "../ctx";
import { useSample } from "../useSample";
import { Empty, Note, PlayButton } from "../ui";
import { approve, MODES, progress, regenerate, reject, retry, setEnabled, type AgentRun, type JobNode, type Mode } from "../agent/graph";
import { interpret, settingsFrom } from "../agent/brief";
import { migrateRun } from "../agent/persist";
import { planProblems } from "../agent/plan";
import { planFor, runFor } from "../agent/runner";

const COLUMNS: { id: string; label: string; of: (n: JobNode) => boolean }[] = [
  { id: "planned", label: t("Planned"), of: (n) => n.status === "planned" || n.status === "ready" },
  { id: "running", label: t("Running"), of: (n) => n.status === "running" },
  { id: "awaiting", label: t("Awaiting your approval"), of: (n) => n.status === "awaiting_approval" },
  { id: "done", label: t("Completed"), of: (n) => n.status === "completed" || n.status === "skipped" },
  { id: "failed", label: t("Failed or stopped"), of: (n) => n.status === "failed" || n.status === "cancelled" },
];

const GATE_WORD: Record<string, string> = { creative: "creative check", spend: "spends money", rights: "voice rights", final: "delivery" };

type Candidates = { candidates?: { character: string; preset: string | null; line: string; voices: { id: string; name: string; engine: string; cloud: boolean }[] }[] };

/** The auditions the agent lined up. Nothing is generated until you press Play; cloud voices ask before they spend. */
function AuditionList({ output, hear, library }: { output: unknown; hear: (v: import("../types").VoiceEntry, text: string) => Promise<string>; library: import("../types").VoiceEntry[] }) {
  const rows = (output as Candidates)?.candidates ?? [];
  if (!rows.length) return null;
  return (
    <div className="small">
      {rows.map((r) => (
        <div key={r.character}>
          <strong>{r.character}</strong>{r.preset ? <span className="muted"> · {r.preset}</span> : null}
          {r.voices.length === 0 ? <div className="muted">{t("No suitable voice in your library.")}</div> : r.voices.map((v) => {
            const entry = library.find((x) => x.id === v.id);
            return <div key={v.id} className="row">{entry ? <PlayButton label={t("Hear {name}", { name: v.name })} get={() => hear(entry, r.line)} /> : null}<span className="grow">{v.name}</span>{v.cloud ? <span className="badge warn">{t("cloud")}</span> : <span className="badge">{t("local")}</span>}</div>;
          })}
        </div>
      ))}
    </div>
  );
}

export default function AgentStudio() {
  const app = useApp();
  const sample = useSample();
  const { project, library, engines, edit, confirmSpend, toast, go } = app;
  const [brief, setBrief] = useState("");
  const [mode, setMode] = useState<Mode>("guided");
  const [localOnly, setLocalOnly] = useState(true);
  const [draft, setDraft] = useState(false);
  const [limit, setLimit] = useState("0");
  const [running, setRunning] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const live = useRef(project);
  live.current = project;
  const currency = engines.prices?.currency ?? "USD";
  const run = useMemo(() => migrateRun(project?.agent), [project?.agent]);
  const reading = useMemo(() => interpret(brief), [brief]);

  if (!project) return <section><h1>{t("Agent Studio")}</h1><Empty title={t("Open a project first")} action={<button className="primary" onClick={() => go("home")}>{t("Open Projects")}</button>}>{t("The agent works on a project's script, cast and takes.")}</Empty></section>;

  const now = () => new Date().toISOString();
  const save = (r: AgentRun) => { live.current = { ...live.current!, agent: r }; edit((p) => ({ ...p, agent: r }), "agent-run"); };

  const applyProposals = () => {
    const s = settingsFrom(reading.proposals);
    if (s.localOnly !== undefined) setLocalOnly(s.localOnly);
    if (s.cloudLimit !== undefined) setLimit(String(s.cloudLimit));
    toast(s.localOnly || s.cloudLimit !== undefined ? "Limits updated from your brief." : "Nothing in your brief changes the limits.");
  };

  const rc = { app, live };

  const makePlan = () => {
    const had = !!run;
    planFor(rc, { brief, mode, localOnly, cloudLimit: Number(limit) || 0, draftCasting: draft });
    toast(had ? "Plan updated. Finished steps whose inputs did not change were kept." : "Plan ready. Review it, then press Start.");
  };

  const go1 = async (from?: AgentRun) => {
    if (running) return;
    const ac = new AbortController();
    abort.current = ac;
    setRunning(true);
    try {
      const res = await runFor(rc, { from, signal: ac.signal });
      if (res.reason && !res.reason.startsWith("The person declined")) toast(res.reason, true);
    } finally {
      setRunning(false);
      abort.current = null;
    }
  };

  const approveNode = async (n: JobNode) => {
    if (!run) return;
    if (n.gate === "spend" && n.estimate > 0) {
      const ok = await confirmSpend({ title: t("Approve this paid step?"), lines: [n.title, n.detail, `Estimated: ${n.estimate.toFixed(2)} ${currency}`, `Spent so far: ${run.spent.toFixed(2)} of ${run.cloudLimit.toFixed(2)} ${currency}`] });
      if (!ok) return;
    }
    const next = approve(run, n.id, now());
    save(next);
    void go1(next); // carry on straight after a yes: the person should not have to press Continue as well
  };

  const problems = run ? planProblems(run, project, library) : [];
  const prog = run ? progress(run) : null;
  const qc = run?.nodes.find((n) => n.kind === "qc" && n.status === "completed")?.output as { problems: number; listen: number; notes: number; findings: { severity: string; text: string }[]; remake: string[] } | undefined;

  return (
    <section className="agent">
      <div>
        <h1>{t("Agent Studio")}</h1>
        <p className="lede">{t("You are the director. Describe what you want; Greenroom plans the production, and works through it with you. Everything the agent changes can be undone, and nothing is delivered without your approval.")}</p>
      </div>

      <div className="card agent-brief">
        <label>{t("Production brief")}
          <textarea rows={3} maxLength={1500} value={brief} onChange={(e) => setBrief(e.target.value)} placeholder={t("For example: Make this a children's animated scene. Keep total cloud spending below $5. Use local models unless cloud generation is necessary.")} />
        </label>
        {brief.trim() && (
          <div className="small" aria-live="polite">
            {reading.proposals.length > 0 && <><strong>{t("What I understood (nothing changes until you decide):")}</strong>
              <ul>{reading.proposals.map((p, i) => <li key={i}>{p.text}</li>)}</ul>
              {settingsFrom(reading.proposals).cloudLimit !== undefined || settingsFrom(reading.proposals).localOnly ? <button className="sm" onClick={applyProposals}>{t("Use these limits")}</button> : null}</>}
            {reading.unmatched.length > 0 && <p className="muted">{t("Not understood, so not used:")}{" "}{reading.unmatched.map((u) => `“${u}”`).join(", ")}.</p>}
          </div>
        )}
        <fieldset className="modes">
          <legend>{t("How much should the agent do?")}</legend>
          {MODES.map((m) => (
            <label key={m.id} className={mode === m.id ? "mode on" : "mode"}>
              <input type="radio" name="mode" checked={mode === m.id} onChange={() => setMode(m.id)} />
              <span><strong>{tr(m.label)}</strong>{m.id === "guided" ? t(" (recommended)") : ""}<br /><span className="muted small">{tr(m.blurb)}</span></span>
            </label>
          ))}
        </fieldset>
        <div className="row wrap">
          <label className="check"><input type="checkbox" checked={localOnly} onChange={(e) => setLocalOnly(e.target.checked)} />{" "}{t("Local only: nothing leaves this computer")}</label>
          <label className="check" title={t("Voices on this PC are chosen as drafts for characters that have none, so takes can be made for you to listen to. Nothing is approved.")}><input type="checkbox" checked={draft} onChange={(e) => setDraft(e.target.checked)} />{" "}{t("Let the agent choose draft voices (never approved)")}</label>
          <label>{t("Cloud spending limit (")}{currency})<input type="number" min="0" step="0.5" value={localOnly ? "0" : limit} disabled={localOnly} onChange={(e) => setLimit(e.target.value)} /></label>
          <button className="primary" onClick={makePlan}>{run ? t("Update the plan") : t("Plan the production")}</button>
        </div>
        {localOnly ? <p className="muted small">{t("Cloud voices are never used and no script or recording is sent to a company. Turn this off to allow cloud voices inside the limit.")}</p> : <p className="muted small">{t("The agent only uses cloud voices inside this limit, asks before paid steps (in Guided mode), and never retries a paid step by itself.")}</p>}
      </div>

      {run && (
        <>
          {problems.map((p) => <Note key={p} kind="warn">{p}</Note>)}
          <div className="row wrap between">
            <div className="small" aria-live="polite">{prog && `${prog.done} of ${prog.total} steps done${prog.waiting ? ` · ${prog.waiting} waiting for you` : ""}${prog.failed ? ` · ${prog.failed} failed` : ""} · spent ${run.spent.toFixed(2)} of ${run.cloudLimit.toFixed(2)} ${currency}`}</div>
            <div className="row">
              {running ? <button onClick={() => abort.current?.abort()}>{t("Stop")}</button> : <button className="primary" onClick={() => void go1()} disabled={run.mode === "manual"}>{prog && prog.done > 0 ? t("Continue") : t("Start")}</button>}
              <button className="sm ghost" onClick={() => go("export")}>{t("Open Export")}</button>
            </div>
          </div>

          <div className="board" role="list" aria-label={t("Production board")}>
            {COLUMNS.map((c) => (
              <div key={c.id} className="board-col" role="listitem" aria-label={tr(c.label)}>
                <h3>{tr(c.label)} <span className="muted">{run.nodes.filter((n) => n.enabled || n.status === "skipped").filter(c.of).length}</span></h3>
                {run.nodes.filter(c.of).map((n) => (
                  <article key={n.id} className={`card board-card ${n.cloud ? "cloud" : ""}`} aria-label={tr(n.title)}>
                    <strong>{tr(n.title)}</strong>
                    <div className="muted small">{tr(n.detail)}</div>
                    <div className="row wrap">
                      {n.cloud && <span className="badge warn">{t("cloud")}{n.estimate ? ` · ~${n.estimate.toFixed(2)}` : ""}</span>}
                      {n.gate !== "none" && <span className="badge">{GATE_WORD[n.gate]}</span>}
                      {!n.enabled && <span className="badge">{t("off")}</span>}
                    </div>
                    {n.error && <div className="small err-text">{n.error}</div>}
                    {n.kind === "audition" && n.status === "completed" && <AuditionList output={n.output} hear={(v, text) => sample(v, text)} library={library} />}
                    {n.kind === "export" && n.status === "completed" && !!(n.output as { path?: string })?.path && <p className="small ok-text">{t("Written:")}{" "}{(n.output as { path: string }).path}</p>}
                    {n.output !== undefined && n.status === "completed" && <details className="small"><summary>{t("Result")}</summary><pre>{JSON.stringify(n.output, null, 1).slice(0, 700)}</pre></details>}
                    <div className="row wrap">
                      {n.status === "awaiting_approval" && <><button className="sm primary" onClick={() => void approveNode(n)}>{t("Approve")}</button><button className="sm" onClick={() => save(reject(run, n.id, now()))}>{t("Reject")}</button></>}
                      {(n.status === "failed" || n.status === "cancelled") && <button className="sm" onClick={() => { const next = retry(run, n.id, now()); save(next); void go1(next); }}>{t("Try again")}</button>}
                      {n.kind === "take" && n.status === "completed" && n.lineId && <button className="sm" onClick={() => save(regenerate(run, [n.lineId!], now()))}>{t("Remake this line")}</button>}
                      {n.kind === "sound" && <button className="sm" onClick={() => save(setEnabled(run, n.id, !n.enabled, now()))}>{n.enabled ? t("Turn off") : t("Turn on")}</button>}
                    </div>
                  </article>
                ))}
              </div>
            ))}
          </div>

          {qc && (
            <div className="card">
              <h2>{t("Audio check")}</h2>
              <p className="small">{qc.problems}{" "}{t("problem")}{qc.problems === 1 ? "" : pluralS}, {qc.listen}{" "}{t("to listen to,")}{" "}{qc.notes}{" "}{t("note")}{qc.notes === 1 ? "" : pluralS}{t(". The check measures; whether a performance sounds natural is your call.")}</p>
              <ul className="small">{qc.findings.slice(0, 8).map((f, i) => <li key={i}><span className={f.severity === "problem" ? "badge warn" : "badge"}>{f.severity === "listen" ? t("listen") : f.severity}</span> {f.text}</li>)}</ul>
              {qc.remake.length > 0 && <button className="sm" onClick={() => save(regenerate(run, qc.remake, now()))}>{qc.remake.length === 1 ? t("Remake only the {n} flagged line", { n: qc.remake.length }) : t("Remake only the {n} flagged lines", { n: qc.remake.length })}</button>}
            </div>
          )}

          <details className="card"><summary>{t("Audit log ({n})", { n: run.audit.length })}</summary>
            <ol className="small audit">{run.audit.slice(-60).reverse().map((a, i) => <li key={i}><span className="muted">{a.at.slice(11, 19)}</span> {a.by} · {a.nodeId} · {a.event}{a.note ? `: ${a.note}` : ""}</li>)}</ol>
            <p className="muted small">{t("Every change the agent makes to the project is one Undo step. Takes keep their usual provenance.")}</p>
          </details>
        </>
      )}
    </section>
  );
}
