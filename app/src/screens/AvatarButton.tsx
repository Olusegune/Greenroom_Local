import { t as tr } from "../i18n";
import { t } from "../i18n";
import { VoiceFace, VoiceMark } from "../voiceMark";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "../api";
import { useApp } from "../ctx";
import { portraitPrompt, toPortrait, validPortrait } from "../portrait";
import { AGE_CHOICES, HERITAGE_CHOICES } from "../avatarLibrary";
import type { VoiceEntry } from "../types";

/** A voice's face. Press it to give the voice a real picture: choose a file, or describe one and have an image model make it. */
export function AvatarButton({ voice, seed, size = 44, role = "" }: { voice?: VoiceEntry; seed: string; size?: number; role?: string }) {
  const [open, setOpen] = useState(false);
  if (!voice) return <VoiceMark id={seed} size={size} />;
  return (
    <>
      <button className="avatar-btn" aria-label={t("Change the picture for {name}", { name: voice.name })} title={t("Change the picture")} onClick={() => setOpen(true)} style={{ background: "none", border: 0, padding: 0, cursor: "pointer", borderRadius: "50%", lineHeight: 0 }}>
        <VoiceFace voice={voice} size={size} />
      </button>
      {open && createPortal(<PortraitDialog voice={voice} role={role} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

/** What the owner says the person in a picture looks like. Appearance only: it never changes how the voice is matched, and a voice shows no person unless a picture is chosen for it. */
export function VoiceLooks({ v, onChange }: { v: VoiceEntry; onChange: (p: Partial<VoiceEntry>) => void }) {
  const g = /^f/i.test(v.gender) ? "Female" : /^m/i.test(v.gender) ? "Male" : /neutral/i.test(v.gender) ? "Neutral" : "";
  return (
    <fieldset className="row wrap" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
      <legend className="muted small">{t("Picture look (appearance only, optional)")}</legend>
      <label className="field" style={{ minWidth: 120 }}>
        {t("Gender")}
        <select aria-label={t("Gender of {name}", { name: v.name })} value={g} onChange={(e) => onChange({ gender: e.target.value })}>
          <option value="">{t("Not stated")}</option>
          <option value="Female">{t("Female")}</option>
          <option value="Male">{t("Male")}</option>
          <option value="Neutral">{t("Neutral")}</option>
        </select>
      </label>
      <label className="field" style={{ minWidth: 150 }}>
        {t("Age")}
        <select aria-label={t("Age of {name}", { name: v.name })} value={v.age ?? ""} onChange={(e) => onChange({ age: (e.target.value || undefined) as VoiceEntry["age"] })}>
          {AGE_CHOICES.map((c) => (
            <option key={c.value} value={c.value}>
              {tr(c.label)}
            </option>
          ))}
        </select>
      </label>
      <label className="field" style={{ minWidth: 190 }}>
        {t("Heritage")}
        <select aria-label={t("Heritage of {name}", { name: v.name })} value={v.heritage ?? ""} onChange={(e) => onChange({ heritage: (e.target.value || undefined) as VoiceEntry["heritage"] })}>
          {HERITAGE_CHOICES.map((c) => (
            <option key={c.value} value={c.value}>
              {tr(c.label)}
            </option>
          ))}
        </select>
      </label>
    </fieldset>
  );
}

function PortraitDialog({ voice, role, onClose }: { voice: VoiceEntry; role: string; onClose: () => void }) {
  const { keys, saveLibrary, confirmSpend, toast, go } = useApp();
  const [prompt, setPrompt] = useState(() => portraitPrompt(voice, role));
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const keep = (portrait: string | undefined) => {
    saveLibrary((l) => l.map((v) => (v.id === voice.id && v.provider === voice.provider ? { ...v, portrait } : v)));
    toast(portrait ? `${voice.name} has a new picture.` : `${voice.name} is back to the automatic picture.`);
  };
  const choose = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/") || f.size > 15_000_000) return toast("Choose a picture file up to 15 MB.", true);
    try {
      keep(await toPortrait(f));
      onClose();
    } catch {
      toast("Greenroom could not read that picture.", true);
    }
  };
  const generate = async () => {
    const ok = await confirmSpend({ title: t("Make a portrait with AI?"), lines: [`Sends this description to Kie's image model (about 8 Kie credits, about USD 0.04, per the model page; Greenroom cannot see your price)`, `For: ${voice.name}`, "You choose whether to keep the picture. A fictional person is asked for; check the result before using it."] });
    if (!ok) return;
    setBusy(true);
    try {
      const out = await api.avatarGenerate(prompt);
      const blob = await (await fetch(`data:${out.mime};base64,${out.imageB64}`)).blob();
      setMade(await toPortrait(blob));
    } catch (e) {
      toast((e as Error).message, true);
    }
    setBusy(false);
  };

  return (
    <div className="scrim" role="presentation">
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="pt-t" style={{ width: "min(640px, 94vw)" }}>
        <h2 id="pt-t">{t("Picture for {name}", { name: voice.name })}</h2>
        <div className="row wrap" style={{ alignItems: "flex-start" }}>
          <div className="stack" style={{ alignItems: "center" }}>
            {made && validPortrait(made) ? <img src={made} alt={t("The new picture")} width={128} height={128} style={{ borderRadius: "50%", objectFit: "cover" }} /> : <VoiceFace voice={voice} size={128} />}
            <span className="muted small">{made ? t("New") : t("Now")}</span>
          </div>
          <div className="stack" style={{ flex: 1, minWidth: 260 }}>
            <button onClick={() => file.current?.click()}>{t("Choose a picture from this computer…")}</button>
            <input ref={file} type="file" accept="image/*" aria-label={t("Choose a picture")} style={{ display: "none" }} onChange={(e) => void choose(e)} />
            <label className="field">
              {t("Or describe one and have it made")}
              <textarea rows={5} value={prompt} maxLength={1500} onChange={(e) => setPrompt(e.target.value)} />
            </label>
            <div className="row wrap">
              <button className="primary" disabled={busy || !keys.kie || prompt.trim().length < 8} onClick={() => void generate()}>
                {busy ? t("Making the picture…") : t("Make a picture (Kie)")}
              </button>
              {!keys.kie && (
                <button className="sm" onClick={() => { onClose(); go("settings"); }}>
                  {t("Add your Kie key")}
                </button>
              )}
            </div>
            <VoiceLooks v={voice} onChange={(p) => saveLibrary((l) => l.map((x) => (x.id === voice.id && x.provider === voice.provider ? { ...x, ...p } : x)))} />
            <p className="muted small">{t("The picture is cut to a square and kept small with the voice. A fictional person is asked for, not a likeness of anyone real. Use only pictures you have the right to use.")}</p>
          </div>
        </div>
        <div className="row end" style={{ marginTop: 16 }}>
          {voice.portrait && (
            <button className="danger" onClick={() => { keep(undefined); onClose(); }}>
              {t("Go back to the automatic picture")}
            </button>
          )}
          <button onClick={onClose}>{t("Cancel")}</button>
          <button className="primary" disabled={!made} onClick={() => { keep(made ?? undefined); onClose(); }}>
            {t("Use this picture")}
          </button>
        </div>
      </div>
    </div>
  );
}
