# Greenroom Local

Private, accent-aware AI voice production for Windows and macOS. Greenroom Local builds on the proven Greenroom editing and production workflow while making local models, managed installation, voice acting and accent verification the center of the product.

> This is a separate application and repository. Development here does not modify the original Greenroom repository, projects, installers, signing identity or update channel.

## Current state: version 0.17.1 (2026-11-19)

![Greenroom Local: the Perform screen with a character's face, written direction and takes](docs/screenshots/04-perform.webp)

Greenroom Local is a Windows desktop app (Tauri 2, React 19, TypeScript, Rust) for directing lifelike AI voice performances: write or paste a scene, cast voices, direct delivery and body sounds, make takes, mix with pauses and sound effects, and export finished audio. It works with cloud engines (ElevenLabs, Inworld, VoiceKiller, Kie) and free engines on your own PC (Piper, Kokoro, Qwen3-TTS, Chatterbox, WazobiaVoice, Stable Audio sound effects, ACE-Step music).

- **Status: a working beta, not a finished release.** Nothing has been judged by ear by the people who wrote the code. Installers are unsigned. See [Release readiness](docs/RELEASE_READINESS.md) and [Handover](docs/HANDOVER.md) for the honest list of what is and is not verified.
- **Checks at 0.17.1:** 1,171 JavaScript tests and 148 Rust tests pass, clippy is clean, the browser smoke run (every screen) shows 0 errors and the accessibility run 0 violations; the built app was used for a full stress test (a 55-line, 4-character scene, 55 takes, 9 sound effects, a 4-minute export).
- **Rules that matter:** every paid action shows a cost sheet first; keys live only in the Windows Credential Manager; takes are never overwritten; nothing about how a voice sounds is claimed unless the owner listened.

See [docs/LOCAL_AI_ARCHITECTURE.md](docs/LOCAL_AI_ARCHITECTURE.md) for how local models are installed and run.

## Release documentation

- [Handover note](docs/HANDOVER.md) - start here to continue on another PC: state, what is tested, how to test the real app, next steps.
- [Windows and Mac installers](docs/MAC.md) - how the Windows and Mac installers are built (the Mac build is prepared but not yet run on a Mac) and what works on a Mac.
- [Agent Studio and MCP](docs/AGENT_AND_MCP.md) - giving Greenroom a script or a brief, and letting other AI agents drive it.
- [Script format](docs/SCRIPT_FORMAT.md) - everything the script reader understands, including `**NAME:** (direction)`, `[PAUSE: 2 seconds]` and `[SFX: ...]`.
- [Avatars](docs/AVATARS.md) - how a face gets onto a voice, a preset or a character.
- [Release readiness](docs/RELEASE_READINESS.md) and [QA results](docs/QA_RESULTS.md) - what passed, what was found, what is not checked.
- [Ideas](docs/IDEAS.md) - what would improve the app next.

- [User guide](docs/USER_GUIDE.md) - the golden path with screenshots: script, cast, direct in your own words, take, export. Menus and shortcuts.
- [Getting started](docs/GETTING_STARTED.md) - install, first project, local voices, keys and export.
- [Release QA](docs/RELEASE_QA.md) - automated coverage, manual acceptance checks and release gates.
- [Product roadmap](docs/PRODUCT_ROADMAP.md) - the next practical improvements and what is intentionally not represented as working today.

## Develop

From `app/`:

```text
npm install
npm run build
npm test
npm run tauri dev
```

The browser build uses the demo backend. Native model installation and inference are available only in the Tauri application.

## Inherited Greenroom capabilities

Sound without limits. Write a scene, give each character a voice, direct how they sound (excited, whispering, laughing, coughing, out of breath), make takes, and export the finished audio. A Windows desktop app.

![Perform: written direction on a line](docs/img/guide-5-perform-direction.jpg)

## What it does

| Area | What it does |
|---|---|
| Script | Write `NAME: line` scenes, with `(directions)` and `# Scene titles`. Any language, mixed languages in a line. Editing never throws away voices or takes. |
| Engines | ElevenLabs, Inworld, VoiceKiller, Kie, Piper (offline, free) and your own local server. A voice belongs to an engine, so choosing a voice chooses the engine. |
| Find a voice | Pick a language by flag (84 languages and accents), see voices from every engine for it. No names needed. |
| Voices | One library: find in ElevenLabs' shared library by language and accent, design a voice from a description, clone from a recording (with a permission tick), add VoiceKiller voices, browse and clone Inworld voices (see [Inworld](docs/INWORLD.md); tested against a fake server only), import your ElevenLabs account voices. |
| Written direction (0.5) | Every line has a Direction box: write how it should be played in plain words (up to 400 characters), click a style (Whisper, Villain, Deadpan and more) to add a full sentence, or let the AI write it, for one line or for the whole scene with each character's feeling followed through. Works with ElevenLabs library, designed and cloned voices and VoiceKiller; other engines say plainly that they cannot act on words. Recent directions are remembered. |
| Menus (0.5) | A standard File, Edit, View and Help menu bar with Ctrl+N, O, S, Shift+S, W and Q. |
| Directing | Each line is a row of words: click between any two words to drop in a sound (laugh, sigh, gasp, grunt, your own), drag the coloured pill to move it, click its x to remove it. Per line: emotion and sound chips (including effort: grunt, strain, pant, wince), style presets (lifting something heavy, out of breath, crying while talking), a plain-language director's note, an insert menu that puts a sound into the words at the cursor, speed and pause. |
| AI Director | Reads the script and suggests the direction for every line; you review and apply. Uses a Kie text model. |
| Cast | A voice and a language label per character, with a sample of their first line. |
| Perform | Emotion and sound chips per line (laugh, sigh, crying, gasp, cough, out of breath and more), speed and pause, three takes at a time, pick the best, add sound clips (sneeze, door) before or after a line. Eleven v4 by default, v3 selectable. |
| Export | Pro audio: 44.1/48/96 kHz, 16/24/32-bit WAV, loudness to a broadcast or online target (BS.1770), stems per character, per-line level, markers inside the WAV, a label track, a cue sheet with provenance and an OpenTimelineIO timeline for editors. Also one file per scene and every line as an original file. Optional looping atmosphere. See docs/PRO_AUDIO.md. |
| Updates | Settings > Updates: Greenroom checks for a newer signed version and installs it only when you press the button. See docs/RELEASING.md. |
| History | Project-wide undo and redo, automatic versions, and daily backups you can open as a new project. See docs/HISTORY.md. |
| Cut list | On Export: a CMX 3600 .edl with every clip at its timecode, for conforming in editing and audio programs. See docs/CUT_LIST.md. |
| Accent test | On Voices: samples of each accent with the same voice and passage after one confirmation, A/B rating, saved and exportable. See docs/ACCENT_SHEET.md. |
| Music | Make music with Suno through Kie on the Timeline (instrumental or vocal, V6 versions), hear each track, put one on the timeline. See docs/MUSIC.md. |
| Saved casts | On Cast: keep who speaks with which voice, reuse it in another project by character name. |
| Timeline | Lanes per character, sound clips, atmosphere and music. Drag lines, overlap dialogue (same-character overlaps crossfade), add music that dips under the voices, with snapping, fades and a source and licence note. See docs/TIMELINE.md. |
| Video with the mix | On Export, with a picture set: write a copy of your video with the Greenroom mix as its sound. The picture is copied, not re-encoded. Needs ffmpeg, which Greenroom can download once and check. See docs/VIDEO_MIX.md. |
| Picture | Add a video, read its exact frame rate, place each line at a timecode (scrub, step by frame, drag on a strip, type a timecode), listen with the picture, and export audio that stays in sync: exact picture length, Broadcast Wave time reference, picture-based timecodes in the cue sheet and editor timeline. See docs/PICTURE_SYNC.md. |
| Studio | Voice rights and consent records (required for clones), prices and a project budget with an over-budget warning, a spend ledger, where every take came from with a fingerprint check, and a production report with an AI disclosure. See docs/STUDIO_TRUST.md. |
| Voice lab | The listening comparison used to pick models. |
| Safety | Every paid action shows a cost sheet first. Keys live in the Windows Credential Manager only. |

## Not built yet
Fountain/PDF/Word import, saved casts reused across projects, a translated interface and a version of the video with the new sound.

## Develop
From `app/`: `npm install`, `npx tsc --noEmit`, `npx vitest run`, `cd src-tauri && cargo test`, `npx tauri build`.
Opening the front end in a plain browser (`npx vite`) uses a free demo backend, so every screen can be viewed without spending.

## New in 0.11.0
- **Voice presets** (sidebar: Presets): 120 starter character voices in 12 genres, with search, filters, compare, favourites, readiness ("Requires voice selection" until a compatible voice exists) and Add to Cast. See `docs/VOICE_PRESET_LIBRARY.md` and `docs/PRESET_SCHEMA.md`.
- **Performance compiler**: type how a line should be played ("begins politely, clears his throat, chuckles quietly, pauses, then delivers the final sentence with restrained menace") under Perform. Greenroom shows exactly what the chosen voice will get, what is approximated and what cannot be sent. See `docs/PERFORMANCE_ENGINE.md`.
- **Agent Studio** (sidebar, with a project open): a production brief, a plan, a board, approval gates, a cloud spending limit and a local-only switch. Manual, Guided (recommended) and Autonomous Draft modes. Delivery is always yours. See `docs/AGENT_STUDIO.md`.
- Quality and honesty: `docs/FEATURE_AUDIT.md`, `docs/QA_RESULTS.md`, `docs/COMMERCIAL_LICENSING.md`.

## New in 0.22.0

- **Light mode** (**Settings, Light mode**) drops blur and movement so Greenroom runs more smoothly on laptops and older computers. **Automatic** turns it on for computers with little memory or few processor threads.
- In Light mode, a local Qwen3-TTS voice leaves memory after 3 idle minutes instead of 15.
- Updated building-block packages with known issues (they are used on Linux only, not in the Windows or Mac app).

## New in 0.21.1

A new update signing key. Copies older than 0.21.1 cannot verify new updates, so install this version by hand once; after that, updates arrive inside the app. Changing the language no longer replays the opening splash screen.

## New in 0.21.0

- **Your language.** The screens can be shown in English, Korean, Simplified Chinese, Spanish or Japanese: use the language button on the Projects screen or in Settings. Some text is still in English, and the translations have not had a native speaker's review.
- **Scripts in other writing.** Full-width colons and brackets are read, sounds can be placed in text written without spaces, and a new character gets the language of their lines.
- **Voices in their language.** Offline Chatterbox and Wazobia are told the language, and a voice preview speaks a sentence in the voice's own language.

## New in 0.20.2

The setup and uninstall programs now carry the Greenroom icon, the Windows icon file is rebuilt so every size reads cleanly, and installing asks Windows to redraw icons (see [Getting started](docs/GETTING_STARTED.md) if a pinned icon is still blank). 0.20.1 simplified the voice and Model Center cards and fixed the Chatterbox server.

## New in 0.20.0
- **Draft casting and character sheets.** The agent can choose *draft* voices on this PC (never approved, clearly marked) so a script runs to takes without you; paragraphs describing each character are read for what they state. See docs/AGENT_AND_MCP.md.

## New in 0.19.0
- **Agents can use Greenroom (MCP).** Settings > Other AI agents: another AI agent (such as Claude Desktop) can create a project from your script, plan a production from a brief and run it, through a local, token-protected server that is off by default. It cannot approve voices, spend past your limit or deliver. See docs/AGENT_AND_MCP.md.

## New in 0.18.0
- **Listen** screen: play each line and press a key for what you hear (Good, Wrong voice, Wrong delivery, Glitch); a live to-do list and saved listening notes. See the user guide.
- **Kie fixed** (0.17.2 and 0.17.3): see docs/PROVIDERS.md.

## New in 0.14 to 0.17 (details in DECISIONS.md D-69 to D-77)
- **0.17.x** Markdown-style scripts (`**NAME:** (direction) words`, bold scene headings, `[PAUSE: n seconds]`, `[SFX: ...]`) are read correctly; written directions become short engine tags (`[softly] [clears throat]`) instead of one long bracket; sound cues from a script can be made (Perform: Make this sound, Make all N missing sounds); ElevenLabs lines get their neighbours as context; the take checks no longer cry wolf; **every voice in a list has a face** (see docs/AVATARS.md); a confirmed voice change on a locked character no longer leaves it half changed.
- **0.16.x** WazobiaVoice lines are no longer padded to 40 seconds; faces are chosen only from stated facts (strict presets); local sound effects work; the screens no longer say "install" while a slow check runs.
- **0.15.x** Delivery presets (Podcast, YouTube, Audiobook, Broadcast, Film, Editor, Training, Game) with stems, scenes and per-line files in Agent Studio.
- **0.14.x** Qwen3-TTS stabilised with reference-clip locking; every dialog and message closes (button, Escape); voices can be designed on this PC.

## New in 0.13.1
- **(Superseded in 0.17.0: every voice now has a face chosen from what it states, see docs/AVATARS.md.)** Voice lists showed a neutral waveform mark, or the picture you chose, instead of a person guessed from its name, description or accent. A character's face comes only from what you stated about them, else initials. A heritage is never read from a script or an accent.

## New in 0.13.0
- **Casting integrity.** A voice is only called a match when it is proven. Every fact about a voice shows its status and where it came from; nothing is guessed from a name; an approved voice is locked and only you can change it; generation and export are checked against it. See `docs/CASTING_MATCH_ENGINE.md` and `docs/CASTING_INTEGRITY_AUDIT.md`.
- **Voice metadata** (sidebar): record what you heard about each voice, with evidence and history. **Cast**: a casting panel per character (what they need, ranked voices with reasons, side-by-side audition, Approve and lock).
- **Agent Studio** casts only proven matches and asks about the rest; approving the cast is always yours.
- **Presets**: the genre tiles have icons and colour.
- With nothing listened to yet, no voice is "verified" and auto-cast assigns nothing: confirm the voices you use in Voice metadata first.

## New in 0.12.3
- **Qwen3-TTS is connected** (experimental). Model Center, Qwen card, "Set up Qwen3-TTS automatically", or the tick in Set up my PC. It makes four described English voices. It is slow on a CPU (about a minute per short line here), a voice can differ a little between lines, and the install is about 6.4 GB. Nobody has listened to it, so it shows as Installed, not Ready.
- The shared installer now installs setuptools first, which a real run showed Qwen needs.

## New in 0.12.2
- **Kokoro is connected.** Model Center, Kokoro card, "Set up Kokoro automatically" (or the Kokoro tick in Set up my PC): installs its runtime, downloads the model and speaks a test line, then adds four English voices to your library. About 2 GB in all; needs internet once. Nobody has listened to it yet, so it shows as Installed, not Ready.

## New in 0.12.1
- **Set up my PC** (Model Center): one confirmation, then Piper and two free English voices are installed in order with progress. Chatterbox (for Re-voice) is an optional tick. Safe to run again: finished steps are skipped.
- **Free preview on this PC**: a preset audition on a cloud voice can play a plain-read local stand-in instead of spending credits. Settings, Local first, makes that the main Audition button. The stand-in is not the cloud voice.

## New in 0.12.0
- **Faces on presets** from the existing portrait library, matched on role, age and presentation, never on accent.
- **Audition with direction**, **character profiles** you can export and import, and an **accent listening test** whose reviews are the only way an accent label can go up.
- **Agent Studio** can line up voice auditions, make a few sound effects inside your limit, and write the finished scene after you approve delivery. The audio check also looks at loudness, music ducking and picture sync.
- **Five demo projects** (four with real local audio), an **accessibility audit** (axe: 0 violations in both themes) and a keyboard pass. See `docs/DEMO_RESULTS.md`, `docs/ACCESSIBILITY.md`, `docs/ACCENT_VERIFICATION.md`, `docs/CHARACTER_PROFILES.md`.
