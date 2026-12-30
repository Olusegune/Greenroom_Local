import { describe, expect, it } from "vitest";
import { applyPronunciations, insertTok, joinTokens, stripTags, tokenize } from "./direct";
import { codeForName, detectLanguage, engineLanguage, nameForCode, sampleLine } from "./lang";
import { parseScript } from "./script";

const parse = (t: string) => parseScript(t, [], []);
const names = (t: string) => parse(t).characters.map((c) => [c.name, c.language]);

describe("scripts in other writing", () => {
  it("reads a full-width colon and full-width brackets", () => {
    const p = parse("小明：你好，你在哪里？\n小红（生气）：我在这儿。");
    expect(p.characters.map((c) => c.name)).toEqual(["小明", "小红"]);
    expect(p.lines.map((l) => [l.text, l.direction.emotion])).toEqual([["你好，你在哪里？", ""], ["我在这儿。", "生气"]]);
  });
  it("gives a new character the language of their lines", () => {
    expect(names("小明：你好。")).toEqual([["小明", "Chinese (Mandarin)"]]);
    expect(names("さくら（怒って）：遅いよ！\n健：本当。")).toEqual([["さくら", "Japanese"], ["健", "Japanese"]]);
    expect(names("민수 (화남): 늦었어")).toEqual([["민수", "Korean"]]);
    expect(names("أدا: أين كنت؟")).toEqual([["أدا", "Arabic"]]);
    expect(names("ADA: Where were you?")).toEqual([["ADA", "English"]]);
  });
  it("puts a sound between two words without adding spaces", () => {
    const t = tokenize("你好，你在哪里？");
    expect(t.length).toBeGreaterThan(2);
    expect(joinTokens(t)).toBe("你好，你在哪里？");
    const withSound = joinTokens(insertTok(t, 1, "laughs"));
    expect(withSound).toMatch(/^你好，\[laughs\]你/);
    expect(joinTokens(tokenize(withSound))).toBe(withSound);
    expect(stripTags(withSound)).toBe("你好，你在哪里？");
  });
  it("still separates English words and tags with spaces", () => {
    expect(joinTokens(tokenize("Hello[laughs]   there."))).toBe("Hello [laughs] there.");
    expect(stripTags("Hello [laughs] there.")).toBe("Hello there.");
  });
  it("applies a pronunciation inside a Chinese sentence", () => {
    expect(applyPronunciations("我去重庆玩", [{ from: "重庆", to: "崇庆" }])).toBe("我去崇庆玩");
  });
});

describe("the language sent to engines and used for samples", () => {
  it("tells names, codes and locales apart", () => {
    expect([codeForName("Yoruba"), codeForName("English (Nigerian)"), codeForName("en-GB"), codeForName("fr"), codeForName("")]).toEqual(["yo", "en", "en", "fr", undefined]);
    expect([nameForCode("zh"), nameForCode("es"), nameForCode("en")]).toEqual(["Chinese (Mandarin)", "Spanish (Spain)", "English"]);
    expect(detectLanguage("[laughs] Come on")).toBeUndefined();
  });
  it("sends only what an engine speaks, the words before the label", () => {
    expect(engineLanguage("chatterbox", "English", "你好")).toBe("zh");
    expect(engineLanguage("chatterbox", "French", "Bonjour")).toBe("fr");
    expect(engineLanguage("chatterbox", "Yoruba", "Bawo ni")).toBeUndefined();
    expect(engineLanguage("wazobia", "Yoruba", "Bawo ni")).toBe("yo");
    expect(engineLanguage("elevenlabs", "French", "Bonjour")).toBeUndefined();
    expect(engineLanguage("qwen", "German", "Hallo")).toBe("de");
    expect(engineLanguage("qwen", "Yoruba", "Bawo ni")).toBeUndefined();
    expect(engineLanguage("inworld", "French", "Bonjour")).toBe("fr");
    expect(engineLanguage("inworld", "English", "Hello")).toBeUndefined();
  });
  it("previews a voice in its own language", () => {
    expect(sampleLine("Japanese")).toMatch(/^おはよう/);
    expect(sampleLine("fr_FR")).toMatch(/^Bonjour/);
    expect(sampleLine("Nigerian Pidgin")).toMatch(/dey/);
    expect(sampleLine("something else")).toBe("Good morning. This is how I sound.");
  });
});
