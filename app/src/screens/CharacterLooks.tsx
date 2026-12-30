import { t as tr } from "../i18n";
import { t } from "../i18n";
import { AGE_CHOICES, HERITAGE_CHOICES } from "../avatarLibrary";
import type { Character } from "../types";

type Look = NonNullable<Character["look"]>;

/** Who a character is: a few words about them, and a stated gender, age and heritage. Used only to choose a picture and a fitting voice. */
export function CharacterLooks({ name, about, look, onChange }: { name: string; about?: string; look?: Look; onChange: (p: { about?: string; look?: Look }) => void }) {
  const set = (k: keyof Look, v: string) => {
    const next: Look = { ...look, [k]: v || undefined };
    if (!next.gender && !next.age && !next.heritage) onChange({ look: undefined });
    else onChange({ look: next });
  };
  return (
    <div className="stack" style={{ gap: 6 }}>
      <label className="field">
        {t("About")}{" "}{name}
        <textarea rows={2} maxLength={300} value={about ?? ""} placeholder={t("For example: a stern grandmother in her sixties")} onChange={(e) => onChange({ about: e.target.value || undefined })} />
      </label>
      <div className="row wrap" style={{ gap: 8 }}>
        <label className="field" style={{ minWidth: 120 }}>
          {t("Gender")}
          <select aria-label={t("Gender of {name}", { name: name })} value={look?.gender ?? ""} onChange={(e) => set("gender", e.target.value)}>
            <option value="">{t("Not stated")}</option>
            <option value="f">{t("Woman or girl")}</option>
            <option value="m">{t("Man or boy")}</option>
          </select>
        </label>
        <label className="field" style={{ minWidth: 150 }}>
          {t("Age")}
          <select aria-label={t("Age of {name}", { name: name })} value={look?.age ?? ""} onChange={(e) => set("age", e.target.value)}>
            {AGE_CHOICES.map((c) => (
              <option key={c.value} value={c.value}>
                {tr(c.label)}
              </option>
            ))}
          </select>
        </label>
        <label className="field" style={{ minWidth: 190 }}>
          {t("Heritage")}
          <select aria-label={t("Heritage of {name}", { name: name })} value={look?.heritage ?? ""} onChange={(e) => set("heritage", e.target.value)}>
            {HERITAGE_CHOICES.map((c) => (
              <option key={c.value} value={c.value}>
                {tr(c.label)}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
