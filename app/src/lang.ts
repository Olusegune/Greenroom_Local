// What language a piece of text is in, the code an engine wants for it, and a sample sentence in it.
import { TILES } from "./languages";

/** Writing with no spaces between words: Chinese, Japanese, Thai, Lao, Khmer and Burmese. */
export const SPACELESS = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

// Only signs that point clearly at one language. Plain Latin letters could be many languages, so they give no answer.
const SIGNS: [RegExp, string][] = [
  [/[\p{Script=Hiragana}\p{Script=Katakana}]/u, "ja"],
  [/\p{Script=Hangul}/u, "ko"],
  [/\p{Script=Han}/u, "zh"],
  [/\p{Script=Thai}/u, "th"],
  [/\p{Script=Lao}/u, "lo"],
  [/\p{Script=Khmer}/u, "km"],
  [/\p{Script=Myanmar}/u, "my"],
  [/\p{Script=Hebrew}/u, "he"],
  [/[ٹڈڑںھہے]/u, "ur"],
  [/[پچژگ]/u, "fa"],
  [/\p{Script=Arabic}/u, "ar"],
  [/\p{Script=Devanagari}/u, "hi"],
  [/\p{Script=Bengali}/u, "bn"],
  [/\p{Script=Tamil}/u, "ta"],
  [/\p{Script=Telugu}/u, "te"],
  [/\p{Script=Greek}/u, "el"],
  [/\p{Script=Georgian}/u, "ka"],
  [/\p{Script=Armenian}/u, "hy"],
  [/\p{Script=Ethiopic}/u, "am"],
  [/[іїєґ]/iu, "uk"],
  [/\p{Script=Cyrillic}/u, "ru"],
  [/[ɓɗƙ]/iu, "ha"],
];

/** The language code of `text`, or undefined when the letters alone cannot tell. */
export function detectLanguage(text: string): string | undefined {
  const words = text.normalize("NFC").replace(/\[[^\]]*\]/g, " ");
  return SIGNS.find(([sign]) => sign.test(words))?.[1];
}

/** The name a character carries for a language code, as the language tiles spell it. */
export function nameForCode(code: string): string | undefined {
  if (code === "en") return "English";
  return (TILES.find((t) => t.lang === code && !t.accent && !t.mixed) ?? TILES.find((t) => t.lang === code && !t.mixed))?.name;
}

/** The code for a language written as a tile name ("Yoruba"), a code ("yo") or a locale ("en-GB"). */
export function codeForName(language: string): string | undefined {
  const l = language.trim();
  if (!l) return undefined;
  const tile = TILES.find((t) => t.name === l) ?? TILES.find((t) => t.name.startsWith(l + " ("));
  if (tile) return tile.lang;
  const code = l.split(/[-_]/)[0]!.toLowerCase();
  return code === "en" || TILES.some((t) => t.lang === code) ? code : undefined;
}

/** The languages the offline Chatterbox model can be told to speak (the same list as runtime/chatterbox_server.py). */
export const CHATTERBOX_LANGUAGES = ["ar", "da", "de", "el", "en", "es", "fi", "fr", "he", "hi", "it", "ja", "ko", "ms", "nl", "no", "pl", "pt", "ru", "sv", "sw", "tr", "zh"];
export const WAZOBIA_LANGUAGES = ["en", "yo", "ha", "ig"];
/** Named in the Qwen3-TTS README (checked 2026-12-30). */
export const QWEN_LANGUAGES = ["de", "en", "es", "fr", "it", "ja", "ko", "pt", "ru", "zh"];

/** The language to send with a line: what the words are clearly written in, else the character's language. Undefined when the engine takes none. */
export function engineLanguage(engine: string, characterLanguage: string, text: string): string | undefined {
  const found = [detectLanguage(text), codeForName(characterLanguage)];
  // Inworld takes short codes and works the language out itself when none is sent (docs.inworld.ai, checked 2026-12-30).
  // "English" is the label a character starts with, so it is not sent: it could be wrong.
  if (engine === "inworld") return found.find((c) => c !== undefined && c !== "en");
  const can = engine === "chatterbox" ? CHATTERBOX_LANGUAGES : engine === "wazobia" ? WAZOBIA_LANGUAGES : engine === "qwen" ? QWEN_LANGUAGES : undefined;
  return can && found.find((c) => c !== undefined && can.includes(c));
}

export const ENGLISH_SAMPLE = "Good morning. This is how I sound.";

// "Good morning. This is how I sound." The Yoruba, Igbo, Hausa and Pidgin lines still want a native speaker's check.
const SAMPLES: Record<string, string> = {
  ar: "صباح الخير. هكذا يبدو صوتي.",
  bn: "সুপ্রভাত। আমার কণ্ঠ এমনই শোনায়।",
  da: "Godmorgen. Sådan lyder jeg.",
  de: "Guten Morgen. So klinge ich.",
  el: "Καλημέρα. Έτσι ακούγομαι.",
  es: "Buenos días. Así es como sueno.",
  fi: "Hyvää huomenta. Tältä minä kuulostan.",
  fil: "Magandang umaga. Ganito ang boses ko.",
  fr: "Bonjour. Voici ma voix.",
  ha: "Ina kwana. Haka muryata take.",
  he: "בוקר טוב. ככה אני נשמע.",
  hi: "सुप्रभात। मेरी आवाज़ ऐसी सुनाई देती है।",
  id: "Selamat pagi. Beginilah suara saya.",
  ig: "Ụtụtụ ọma. Otu a ka olu m dị.",
  it: "Buongiorno. Questa è la mia voce.",
  ja: "おはようございます。私の声はこんな感じです。",
  ko: "좋은 아침입니다. 제 목소리는 이렇습니다.",
  ms: "Selamat pagi. Beginilah bunyi suara saya.",
  nl: "Goedemorgen. Zo klink ik.",
  no: "God morgen. Slik høres jeg ut.",
  pl: "Dzień dobry. Tak właśnie brzmię.",
  pt: "Bom dia. É assim que eu soo.",
  ru: "Доброе утро. Вот как звучит мой голос.",
  sv: "God morgon. Så här låter jag.",
  sw: "Habari za asubuhi. Hivi ndivyo ninavyosikika.",
  th: "อรุณสวัสดิ์ เสียงของฉันเป็นแบบนี้",
  tr: "Günaydın. Sesim böyle.",
  uk: "Доброго ранку. Ось як звучить мій голос.",
  ur: "صبح بخیر۔ میری آواز ایسی ہے۔",
  vi: "Chào buổi sáng. Giọng của tôi là thế này.",
  yo: "Ẹ káàárọ̀. Bí ohùn mi ṣe rí nìyí.",
  zh: "早上好。这就是我的声音。",
};

export function sampleLine(language: string): string {
  if (/pidgin/i.test(language)) return "Good morning o. Na so I dey sound.";
  return SAMPLES[codeForName(language) ?? "en"] ?? ENGLISH_SAMPLE;
}
