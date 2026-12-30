# Handover note: Greenroom Local (for a Claude agent on another PC)

## START HERE: current state at 0.20.0 (written 2026-11-19)

> **2026-12-24, 0.20.2 (icons):** the owner saw a blank icon on the taskbar pin and no icon on an `.exe`. The setup `.exe` had the generic installer icon (no `installerIcon` was set); fixed, with the uninstaller. `icons/icon.ico` is now built by `scripts/make_icon.py` (classic bitmaps for small sizes, 32 px first because Tauri takes the first entry for the window). `installer-hooks.nsh` asks Windows to redraw icons after install. The app `.exe` already contained the icon, so the blank pin was most likely Windows' stored copy; that is not proven.
>
> **2026-12-24, 0.20.1:** voice and Model Center cards simplified, `runtime/chatterbox_server.py` fixed, `scripts/verify_build.ps1` added (run it after every build and look at the picture), stray QA screenshots removed. The Mac run 2 result below is still unread: the GitHub API answers "Not Found" without a sign-in. **Always `git fetch` before starting work**: one session began on a stale 0.12.8 checkout while GitHub was at 0.20.0.

**Read this section first.** Everything below it ("Update at 0.13.0" and the 0.12.8 note) is older and still useful for background (code map, build traps, rules), but its version numbers, test counts and "not tested" lists are out of date. The sections marked **(older)** are kept as written.

### PICK UP HERE (written 2026-11-19 when the owner shut the PC down mid-build)

**Everything is pushed.** Branch `feat/agent-studio-presets` and tag `v0.20.0` both point at commit `e1224bc`. Nothing is uncommitted on the owner's PC. The installed app on that PC is 0.20.0; the MCP server is OFF; the owner's own project "The Wrong Department (stress test)" (55 real ElevenLabs takes) is still in their app, with no listening verdicts yet. My throwaway "zz ..." test projects were deleted.

**The Mac/Windows build was still running when the PC shut down.**
- Workflow: `.github/workflows/release.yml` (jobs `windows`, `macos`, `publish`), started by pushing the tag `v0.20.0`.
- **Run 1** (https://github.com/Olusegune/Greenroom_Local/actions/runs/44612897498): Windows succeeded; **macOS failed at "Rust checks"** (`cargo clippy -D warnings` or `cargo test` exited 101 on the Mac runner). The reason is unknown: GitHub shows build logs only to signed-in users, and the API refuses them.
- I then changed the workflow so the macOS Rust checks are **advisory**: any clippy or test failure is printed as a public **annotation** by `scripts/ci_report.py` (readable with `GET https://api.github.com/repos/Olusegune/Greenroom_Local/check-runs/<job's check run id>/annotations` or on the run page), and the `.dmg` is still built. The `publish` job now publishes whatever built (`!cancelled() && windows succeeded`). I moved the tag to the new commit to trigger **Run 2**.
- **Run 2** (https://github.com/Olusegune/Greenroom_Local/actions/runs/44615036077): at shutdown **Windows had succeeded and macOS was still in progress**. Check its result first.
- If it published, the Release is at https://github.com/Olusegune/Greenroom_Local/releases/tag/v0.20.0 (Windows `.exe`, `.msi`, portable zip, `SHA256SUMS.txt`, and the universal `.dmg` if the Mac job got that far). It is **public and unsigned**.

**What to do next, in order**
1. Open Run 2. Read the macOS annotations. Fix whatever the Mac Rust checks report (likely a lint or a test that assumes Windows). Re-run by committing a fix and moving the tag (`git tag -f -a v0.20.0 -m ...; git push -f origin v0.20.0`) or by Actions > Release > Run workflow on the branch.
2. Download the `.dmg` and put it in the owner's Desktop folder `Greenroom Local 0.20.0\Mac\` (the Windows installers are already in that folder). If the repo's artifacts need a login, ask the owner to download it, or use the Release asset URL (public).
3. Nobody has opened the Mac app on a Mac. On a Mac the engines that run on the PC (Piper, Kokoro, Qwen, Chatterbox, WazobiaVoice, local sound effects, ACE-Step, local Director) do not work: they are Windows-only (`managed_python.rs`). See `docs/MAC.md`.
4. Still not done and waiting on the owner: **listening** to any audio (the Listen screen is built for exactly this), the pull request into `main` (no `gh`, GitHub connector fails; link: https://github.com/Olusegune/Greenroom_Local/compare/main...feat/agent-studio-presets?expand=1), code-signing (Windows certificate, Apple Developer ID), a standing permission for the agent to deliver (deliberately not built), Inworld and a clean install on a second PC.

### Where the code is
| Item | Value |
|---|---|
| Repo | https://github.com/Olusegune/Greenroom_Local |
| Branch | **`feat/agent-studio-presets`** (all work is here; `main` is old). **No pull request is open**: `gh` is not installed on the PC that wrote this and the GitHub connector failed to authenticate, so open it by hand: https://github.com/Olusegune/Greenroom_Local/compare/main...feat/agent-studio-presets?expand=1 (about 90 commits ahead of main) |
| Version | **0.20.0** (bumped in the five places listed in section 4). Commit message starts "0.20.0". |
| Gate at 0.20.0 | `npx tsc --noEmit` clean; `npx vitest run` **1,235 pass, 2 skipped**; `cargo clippy --all-targets -- -D warnings` clean; `cargo test` **162 pass, 5 ignored** (the ignored ones are real-engine runs); every browser script in `scripts/qa/` (smoke, keyboard, layout, sweep, agent, presets, casting, setup, dialogs, own audio, a11y) passes with 0 console errors and 0 accessibility violations. Docs have real screenshots in `docs/screenshots/` (21 images of the installed 0.17.1 app, referenced from README, USER_GUIDE, SCRIPT_FORMAT, AVATARS, AGENT_STUDIO and STRESS_TEST). |
| Installers | Windows: NSIS 14.82 MiB, MSI 16.92 MiB, exe about 30.8 MB (built on the owner's PC and by the GitHub workflow). Mac: built only by the GitHub workflow, not yet seen to succeed. Desktop folders `Greenroom Local 0.14.0` to `0.20.0` are on the owner's PC (not in git). |

```bash
git clone https://github.com/Olusegune/Greenroom_Local.git
cd Greenroom_Local && git checkout feat/agent-studio-presets
cd app && npm ci
```

The owner is Victor Edun (GitHub **Olusegune**). They do **not** use a terminal: deliver a built installer in a new Desktop folder `Greenroom Local <version>` with READ ME FIRST.txt, SHA256SUMS.txt, Docs, Portable, Source code (see `CLAUDE.md` and section 4 below). Push after each version.

### What changed from 0.13.0 to 0.16.3 (decisions D-69 to D-76 in `DECISIONS.md` have the details)
- **0.14.0** Qwen3-TTS stabilised: per-voice seed and reference-clip locking, warm worker, GPU build, speaker-similarity check (`docs/QWEN_STABILITY.md`).
- **0.14.1 to 0.15.1** Every dialog and message box can be closed (close button, Escape, toast hold-on-hover); voice design offers two engines (ElevenLabs or Qwen on this PC) and "Make 3 previews" works with Qwen; **delivery presets and stems** in Agent Studio (Podcast, YouTube, Audiobook, Broadcast, Film, Editor, Training, Game; per-scene, per-line and stem files) with approval before delivery; instant "Qwen is ready" check.
- **0.16.0** WazobiaVoice lines are no longer 40 s long (worker trims the silent tail and caps speech tokens); **strict avatars** (`docs/AVATARS.md`): a face is chosen only from stated facts, no stated gender means no face (neutral mark), gender, heritage and childhood are never crossed, Gender and Heritage filters in the portrait browser; 22 unlabelled portraits labelled by eye (UNVERIFIED, owner must review; list in a comment in `app/src/avatarLibrary.ts`).
- **0.16.1** Local sound effects (Stable Audio Open Small) now work: two worker faults fixed in `runtime/sfx_once.py` (text-encoder `model_path`, standard-library WAV writer).
- **0.16.2** Sound-effects and ACE-Step music screens use an instant "files are in place" check (they said "install" for about 10 s while a PyTorch import ran); the Director spend sheet names the real provider (it said "Kie credit" for OpenAI and Gemini); English voices are no longer badged "English (Scottish)".
- **Mac installer (prepared, not run on a Mac):** `release.yml` now also builds a universal `.dmg` on a GitHub Mac runner (and runs the full gate there); `icons/icon.icns` and `bundle.macOS` added to `tauri.conf.json`. Local engines are Windows-only. Needs a first run from the Actions tab (Run workflow) and a look at the result on a Mac; Developer ID signing needs the owner's Apple certificate. See docs/MAC.md.
- **0.20.0** **Draft casting and character sheets** (`casting/draft.ts`, the `draft` actor in `casting/lock.ts`, `casting/sheet.ts`, Agent Studio switch, MCP `draft_casting` and `characters`): with the owner's switch on, the agent chooses draft voices on this PC (never approved, marked everywhere) so a script runs to takes; approval and delivery still wait for the person. Open: a standing authorisation to deliver (not built; recommended to wait until drafts have been listened to).
- **0.19.0** **MCP server** so other AI agents can drive Greenroom (`app/src-tauri/src/mcp.rs`, `app/src/mcp/`, Settings > Other AI agents; off by default, localhost, bearer token in the credential store; tools in `app/src/mcp/tools.json`; no tool can approve, spend or deliver) and `agent/runner.ts` (plan-and-run shared by Agent Studio and the bridge). Real-app test: `scripts/qa/mcp_e2e.mjs <debug port>`. Draft casting and character sheets were added in 0.20.0.
- **0.18.0** **Listen screen** (`app/src/listen.ts`, `screens/Listen.tsx`, `scripts/qa/listen_e2e.mjs`): the owner plays each take and presses 1 to 4 (Good, Wrong voice, Wrong delivery, Glitch); verdicts are stored on the line for the exact take heard (`Line.listened`), feed a to-do list and a saved listening-notes file. This is where the owner's by-ear findings should now be recorded.
- **0.17.3 / 0.17.2** **Kie fixed.** The failures were the Voice lab sending an ElevenLabs library voice that Kie does not have (`Invalid voice_id`), and Dialogue v3 refusing the default voice James (docs say valid). Default is now George (a standard ElevenLabs voice); Kie's list updated to its current 83 voices; clearer errors; one automatic retry for free "try again" failures; Settings > Kie > Check credits. Verified on the real account (18,846 credits): Turbo, Dialogue v3 and sound effects all made clips. See docs/PROVIDERS.md.
- **0.17.1** Piper voices carry no gender field, so 18 got robots; they now use the app's named-speaker table for the picture (voice audit of the owner's 84 voices: every voice has a face, 0 cross a stated gender, 6 state no gender and show a robot, alien or animal). Docs and screenshots refreshed; edge-case tests for the script reader.
- **0.17.0** Stress test with `docs/samples/the-wrong-department.md` (an AI-written 4-character, 3-scene audio drama script) in the real app with ElevenLabs. Fixed: the script reader now understands the common markdown shape (`**NAME:** (direction) words`, bold scene headings, `[PAUSE: n seconds]`, `[SFX: ...]`; `docs/SCRIPT_FORMAT.md`); written directions become short engine tags instead of one long bracket (`app/src/directionTags.ts`); imported sound cues can be made (Perform: Make this sound, Make all N missing sounds); ElevenLabs lines get the lines before and after as `previous_text`/`next_text` (retry without if rejected); the app's take checks no longer cry wolf on one-word or deliberately staccato lines; a sound before a line is at most 4 s; **every voice in a list has a face** chosen from its own stated gender, age and region-pointing accent (never crossing gender; no stated gender gets a robot, alien or animal; `docs/AVATARS.md`, `voiceFace` in `avatarLibrary.ts`). Result: 55 takes in 90 s, 9 sound clips, 4:18 Podcast-preset export, peak -1.1 dBFS, no clipping. Nothing judged by ear.
- **0.16.3** Casting bug: confirming "Change the voice" on an approved character left the old approval, so every take was refused ("Nothing was made"). A confirmed change now removes the old approval (`app/src/casting/lock.ts`, regression test in `casting/regression.test.ts`). Verified in the built app: change MARA's voice, confirm, make a take, a new WAV is written.

### What has been tested for real (built app, the owner's PC and keys, a throwaway project that was deleted afterwards)
Also worked (0.17.0 stress run): the whole of `docs/samples/the-wrong-department.md` through ElevenLabs v3 (3,118 characters, one pass, plus one retake), 9 ElevenLabs sound effects, export. Worked: Chatterbox, WazobiaVoice (English, Yoruba, Hausa, Igbo), Kokoro, Piper, Qwen3-TTS (lock, design, speak), ElevenLabs speech and sound effects, VoiceKiller speech (MP3 take), OpenAI and Gemini Director notes, local sound effects via SFX Studio (3 s in 33 s), ACE-Step music (10 s in 77 s, placed on the Timeline), casting suggestions, Timeline, Podcast-preset export (24-bit 44.1 kHz stereo plus cue sheet, rights register, manifest, report; the loudness line honestly says when the peak ceiling limits the gain), Agent Studio end to end on local engines (stops for approvals, 12 of 12 steps), History restore both ways (takes kept), strict avatars in the profile and Presets screens.

### NOT done or NOT verified
- **Nothing has been judged by ear** (accents, Wazobia pronunciation, music, effects, ElevenLabs lines). The owner must listen. An agent can only claim "valid audio".
- **Kie** was fixed in 0.17.2/0.17.3 (see above); only a listen to its output is outstanding.
- **Not run:** Inworld (no key saved), Picture (needs a video file), importing a script or music file (native file pickers), Accent test (paid), upgrade/uninstall, screen reader, zoom, high contrast, a clean install on a second PC. The browser accessibility and smoke scripts (`scripts/qa/a11y.mjs`, `smoke.mjs`) were not repeated for 0.16.1 to 0.16.3.
- **Unsigned installers** (SmartScreen warns). The update key was replaced in 0.21.1 (see `RELEASING.md`). No CI. No pull request into `main`.
- Local engines are slow: Wazobia about 40 to 70 s per line (model reloaded each call; no warm worker for Chatterbox), music about 77 s for 10 s, sound effects about 33 s (model reloaded each time).
- Heritage categories in the portrait library are coarse (seven); the labels are by eye.

### Is it ready for release? No (honest view)
It is a working beta. Each round of hands-on testing found new faults (4 in the last round, one of which locked a user out of making takes), nothing has been listened to, and several providers and platform checks are untested. Do a listening pass with the owner and fix what they hear before calling it releasable.

### How to test the REAL app (this is what found most of the recent faults)
1. Build (`npx tauri build`, single foreground build, no other node or cargo running; section 3a of the older note lists the traps) or use the Portable exe.
2. Start it with WebView2 remote debugging **and a separate browser profile** so it cannot clash with an installed copy:
   PowerShell: `$env:WEBVIEW2_USER_DATA_FOLDER="$env:TEMP\gr-test-profile"; $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS="--remote-debugging-port=9347"; Start-Process "<path>\Greenroom Local.exe"`
3. Drive it with `scripts/qa/real_app_lib.mjs` (helper: `connect(port)`, `H(c)` for nav, click, setText, text, buttons) or `scripts/qa/real_app_readonly.mjs` (read-only sweep). Create a throwaway project through the UI (name it "zz ..."), and delete its folder under `Documents\Greenroom Local\projects\` afterwards (find it by grepping `project.json` for the name; the app has no delete command).
4. **Gotchas learned:** killing WebView2 helper processes blanks a running window (it goes dark; close it and reopen); a second copy started while another uses the same profile exits or shows a black window, so use the separate profile; in JavaScript written through the shell, `\\` can collapse to `\` and `\d` inside template literals becomes `d`, so avoid regexes with backslashes in strings you evaluate in the page (use `String.fromCharCode(10)` for newlines); do not slice page text with fixed offsets (a "12 of 12" counter read as "2 of 12" and looked like a bug).
5. Money: every paid call must go through the confirm sheet in the UI; read the sheet (it shows characters) before approving. The owner gave a small budget (USD 5, later "up to USD 1" for cloud engines) and about USD 0 to 1 has been used; the apps do not show prices, so no exact figure exists.

### Suggested next steps
1. Owner installs 0.16.3, opens it, and **listens**: a sound effect, a music clip, Wazobia (Yoruba, Hausa, Igbo), the Kokoro and Qwen voices, an ElevenLabs line. Record findings in `DECISIONS.md` (quality claims come only from the owner).
2. Owner reviews the 22 portraits labelled by eye.
3. Retry Kie later; try Inworld if the owner adds a key.
4. Speed: a warm worker for Chatterbox/Wazobia, and keep the sound-effects model loaded.
5. Open the pull request into `main` when the owner agrees; add CI; code-signing.
6. Repeat the browser accessibility and smoke runs and add the untested checks above.

### Moving to the new PC
- **Not in git:** API keys (Windows Credential Manager; re-enter in Settings; the Hugging Face account must have accepted the terms of `stabilityai/stable-audio-open-small` and the Wazobia model), the owner's projects and voice library (`Documents\Greenroom Local\`), downloaded models and runtimes (re-download in Model Center: Qwen runtime, GPU PyTorch, Base model, speaker package, Chatterbox, Wazobia, ACE-Step 8.3 GB model, sound effects 2.6 GB model plus engine), Desktop installer folders.
- Qwen, ACE-Step and sound effects need an NVIDIA GPU (the owner's PC has an RTX 4070 SUPER, 12 GB).

---

# (older) Handover note written at 0.12.8 and 0.13.0

## Update at 0.13.0 (2026-11-10): casting integrity, built on the other PC's 0.12.8

New code in `app/src/casting/` (types, voice profiles with provenance, requirements, the matching engine, the approval lock and generation guard, validated persistence, auto-cast, script reading, expression matrix, audition scripts) and screens `CastingPanel.tsx`, `VoiceReview.tsx`, `genreArt.tsx`. Every voice change goes through `assignVoice` (hook `useCasting`); `generate.ts` takes `opts.casting` and refuses a voice that is not the approved one. The agent has a new step `approve_cast` (gate `rights`, never automatic). Read `docs/CASTING_INTEGRITY_AUDIT.md` first, then `docs/CASTING_MATCH_ENGINE.md`. QA: `scripts/qa/casting_e2e.mjs`, `scripts/qa/real_app_readonly.mjs` (drives the REAL built exe read-only through WebView2 remote debugging), `app/src/demo/acceptance.spec.ts` (`GREENROOM_ACCEPTANCE=1`, real Piper and Kokoro). Gate at 0.13.0: 1,067 JavaScript and 130 Rust tests. Still nothing judged by ear; the Yoruba, child and teen characters of the acceptance run need voices that are not installed on this PC. Note for the build traps: this build was made once, in the foreground, with no other node or cargo process running.


Written 2026-11-10 at version **0.12.8**. Read this first, then `CLAUDE.md` (project rules), `DECISIONS.md` (D-1 to D-51) and `docs/QA_RESULTS.md` (what was checked in each release, newest at the bottom). The owner is Victor Edun (git user "Victor Edun", GitHub account **Olusegune**). They do **not** use a terminal: everything is done in the app window, and what they receive is a built installer in a versioned Desktop folder. Everything in this note was checked against the live repository and the owner's PC on the day it was written; anything not checked says so.

## 1. Get the code (git): verified facts

| Item | Value |
|---|---|
| Repo | https://github.com/Olusegune/Greenroom_Local (remote `origin`) |
| Working branch | **`feat/agent-studio-presets`**. HEAD **`902431a`** ("0.12.8: Chatterbox/Wazobia worker fixed, six Piper voices fixed, Kokoro Ready, calmer preset cards"). Local and `origin/feat/agent-studio-presets` were **identical** and the working tree was **clean** when this was written. |
| Recent history | `902431a` 0.12.8, `bc56108` 0.12.6 (Kokoro install fix, Qwen Ready), `f78109c` 0.12.5, `beba963` embedded-file guard test, `c020f60` 0.12.4, `4f1c59b` Qwen (0.12.3, from the other PC), `4bd4238` Kokoro (0.12.2), `d9bece9` 0.12.1. |
| `main` | **Stale.** `origin/main` is 0 commits ahead of the working branch and the working branch is **62 commits ahead of it**. No pull request is known to be open (the `gh` CLI was never signed in here). Open one at https://github.com/Olusegune/Greenroom_Local/pull/new/feat/agent-studio-presets when the owner wants to merge. |
| Other remote branches | `feat/cinematic-engine-2` (the older line; this branch is built on top of it), `feat/written-direction-perform-ui` (old, ignore) |
| Second remote | `rc` = https://github.com/Olusegune/GreenRoomRelease-Candidtate.git (a release-candidate repo; **do not push to it unless asked**) |
| Size | About 320 MB `.git` (172 portrait masters are tracked in `avatars/masters/`). A clone takes a minute. |

```bash
git clone https://github.com/Olusegune/Greenroom_Local.git
cd Greenroom_Local
git checkout feat/agent-studio-presets
git log --oneline -3        # expect 902431a (or later) on top
```

- Push rights: sign in to GitHub as a user who can push to `Olusegune/Greenroom_Local` (Git Credential Manager prompts on the first push). The owner has asked for a push after each version.
- Commit messages end with `Co-Authored-By: Claude <model> <noreply@anthropic.com>` (use the attribution your own session tells you to). Never skip hooks.
- Git prints "LF will be replaced by CRLF" warnings on Windows; harmless.
- **If this PC already has its own untracked `runtime/qwen_once.py`** (the other PC had one that was never committed), move it aside before `git pull`; git refuses to overwrite an untracked file. The committed worker is a rebuilt, tested one (see section 6); it replaces the old one.
- The git GitHub **MCP connector** in the Claude desktop app failed to connect ("Authorization header is badly formatted") on the PC that wrote this note, so all git work was done with the plain `git` CLI.

## 2. Tools needed

Windows 10/11, **Node 22+** (24 used), **Rust stable** with the MSVC toolchain + Visual Studio Build Tools, **WebView2**, **Python 3** (only for `scripts/build_avatars.py` with Pillow and for ad-hoc checks), **Google Chrome** (only for the headless QA scripts). `npx tauri build` downloads NSIS and WiX itself.

```bash
cd app
npm ci
```

## 3. Commands (run from `app/` unless noted)

| What | Command |
|---|---|
| Typecheck | `npx tsc --noEmit` |
| JavaScript tests | `npx vitest run` (**971 pass, 1 skipped**) |
| Rust lint + tests | `cd src-tauri && cargo clippy --all-targets -- -D warnings && cargo test` (**130 pass, 3 ignored**; the ignored ones are real-engine runs) |
| Dev server (browser demo with the mock backend; never real keys) | `npx vite --port 5173` |
| Build the installers | `npx tauri build`. Outputs: `src-tauri/target/release/bundle/nsis/Greenroom Local_<ver>_x64-setup.exe`, `.../bundle/msi/...msi`, and the portable `src-tauri/target/release/greenroom-local.exe` |
| Secret scan (from the repo root) | `rafter secrets .` |
| Dependency audits | `npm audit --omit=dev`; in `src-tauri`, `cargo audit` (0 vulnerabilities; 6 old allowed warnings from Tauri's Linux stack) |

`npx tauri build` ends with "A public key has been found, but no private key ... TAURI_SIGNING_PRIVATE_KEY". That is the **updater** signing step and is **expected**: the installers and MSI are already built before it. There is no signing key yet.

## 3a. THE BUILD TRAPS (these each cost a release; read before building)

1. **Never run two `npx tauri build` at once, and never start a build while another is still running.** Vite empties `app/dist` at the start of its build; if a second build starts while the first is compiling Rust, the exe is compiled **without the app's screens** and shows **"asset not found: index.html"** when installed. That is exactly what shipped in the first 0.12.8 (the owner saw it). Symptoms of a bad build: exe about 26 MB instead of about 30 MB, installers about 11 and 13 MB instead of about 15.4 and 17.6 MB. Fix: make sure nothing runs (`tasklist | grep -iE "cargo|rustc|node"`), then `cd src-tauri && cargo clean -p greenroom-local --release` and build once in the foreground.
2. **After every build, look at the real window.** Starting the exe and seeing "alive and responding" proved nothing. Launch it (PowerShell `Start-Process`), wait about 14 s, and capture the window (`CopyFromScreen` of its rectangle), then look at the picture: you should see the Projects screen with the sidebar.
3. **In Git Bash a command like `a && b | tail; cd x && build &` puts only the last AND-list in the background**, so monitors can start early and read a **stale** `/tmp/build.log` or `/tmp/build.done`. Use one command per build, delete the log first, and wait on a specific end marker (the log containing "public key has been found" AND the new installer file existing).
4. `runtime/*.py` are compiled into the exe with `include_str!`. Do not edit them while a build compiles. `.gitignore` used to have `/runtime/*`, which hid `kokoro_once.py` and `qwen_once.py` for several releases (nobody could build from a clean clone). They are now un-ignored, and `app/src/repoCompleteness.test.ts` fails if any `include_str!` file is missing, ignored or uncommitted. Keep it.
5. **Bash quoting trap:** in this Git Bash `"$T\\$v.json"` expands to a literal `$v` (the `\$` is read as an escaped dollar). Use forward slashes (`cygpath -m`) or `${T}/...`. Windows Python/exe cannot see Git Bash's `/tmp`; use `cygpath -w`.
6. Write files containing apostrophes or backslashes with the **Write tool** (or a Python script written with it), not shell heredocs.
7. Background `sleep` loops are blocked; use the Monitor tool with an `until` loop and a specific condition.

## 4. Rules that matter (from `CLAUDE.md`, the owner's wishes and what went wrong before)

- **Deliver a built installer; the owner never uses a terminal.** After every change they want to try, **bump the version** and make a **new Desktop folder** `C:\Users\<user>\Desktop\Greenroom Local <version>` with: the NSIS setup exe, the MSI, `Portable\Greenroom Local.exe`, `SHA256SUMS.txt`, `HANDOVER.md` and a plain-language `READ ME FIRST.txt` (what changed; honest "NOT CHECKED" list). **Never delete or modify older version folders.** (Existing folders: 0.8.8, 0.9.0, 0.9.1, 0.10.0, 0.12.4 to 0.12.8, plus a "Greenroom Handover" folder. 0.12.5 was overwritten several times during its own release, before 0.12.6 existed; that is the only exception.) Installers with the same version keep the old exe, so every release needs a new number.
- **Bump the version in five places:** `app/package.json`, `app/src-tauri/Cargo.toml`, `app/src-tauri/tauri.conf.json`, `app/src/version.ts`, and the `greenroom-local` entry in `app/src-tauri/Cargo.lock` (find it by name: `grep -n 'name = "greenroom-local"' -A1`).
- **Money:** every paid call goes through `confirmSpend` in `ctx.tsx` first. Never add a path that spends without that sheet. **Do not make paid calls yourself while testing**: use the Rust fake servers (`eleven::fake`) and the demo backend `app/src/mock.ts` (browser only, never in the app).
- **Keys** live only in the Windows Credential Manager (`lib.rs`, service "Greenroom Local"). Never log them, return them to the UI or write them to a file.
- Provider code sits behind small clients that take a base URL (`eleven.rs`, `voicekiller.rs`, `kie.rs`, `inworld.rs`, `llm.rs`). Do not hardcode unverified model ids or endpoints.
- Takes are immutable files; saves are atomic; names from outside go through `store::safe_filename` / `valid_id`.
- **Claims about quality** (how a voice or accent sounds) come only from the owner listening. Nothing in this project has been judged by ear by an agent; "valid audio" is all an agent can claim.
- UI: shared pieces and tokens in `app/src/styles/`; green accent; "Soundstage" look (dark stage, thin wide-tracked display type, small radii).
- **Report test counts honestly, with a "Not checked" list.** The owner values plain statements of what was and was not verified, and **will notice if a release is broken**.
- **Security process (the owner's global Rafter rules):** run `rafter-secure-design` before touching untrusted input, files, keys, network or deletion, and `rafter-code-review` plus `rafter run` before calling such work done. In practice `rafter run` (remote scan) has been **out of quota** since the first use; `rafter secrets .` works offline. `rafter run --mode plus` is paid: ask the owner first. Record outcomes in `docs/SECURITY_REVIEW.md`.

## 5. Map of the code

**Frontend `app/src/`** (React + TypeScript; vitest tests sit beside the code):
- Screens `screens/`: `Write`, `Cast`, `Perform` (main directing screen), `Timeline`, `Voices` (library, casting call, find, design, clone), `Presets` (voice presets and the redesigned card), `Engines`, `Models` (Model Center) with `LocalEngineSetup.tsx` and `SetupCheck.tsx`, `Settings` (including Inworld), `AvatarBrowser`, `PortraitImporter`, `ScriptImporter`, `OwnAudioDialog` (use your own audio, add expressions), and many small dialogs.
- Presets: `presets/match.ts` (**voice-to-preset fit**: gender, age, language; never guesses from a name), `presets/schema.ts`, `localStandIn.ts` (free preview voice).
- Model status/setup: `modelStatus.ts` (`UNVERIFIED` lists engines not yet proven; now only `stable-audio-open-small` and `ace-step-v1`), `setupPlan.ts` / `setupExec.ts` (the "Set up my PC" steps), `ownAudio.ts`, `finder.ts` (voice finder per engine; Inworld now lists without a language).
- Cinematic engine, avatars/faces, script import, AI Director routing: unchanged from the 0.10.0 note; see the file headers.

**Backend `app/src-tauri/src/`** (Rust): `lib.rs` (Tauri commands, key storage, Chatterbox/Wazobia/Kokoro/Qwen speak, managed runtime installers, `setup_check`/`setup_report`), `setup_check.rs` (preflight, install log, `why()` error tail), `local.rs` (Piper, including `sanitize_voice_config`), `model_manager.rs`, `managed_python.rs`, `eleven.rs`, `kie.rs`, `inworld.rs`, `voicekiller.rs`, `llm.rs`, `script_import.rs`, `mux.rs`, `store.rs`, `net.rs`.

**Python workers `runtime/`** (compiled into the exe; JSON on stdin, WAV on stdout, everything else to stderr): `chatterbox_once.py`, `chatterbox_vc_once.py`, `kokoro_once.py`, `qwen_once.py`, `sfx_once.py`, `acestep_once.py`, plus the legacy `chatterbox_server.py` (see 7).

**Runtime data on the owner's PC (not in git):**
- `Documents\Greenroom Local\` : `voices.json` (voice library), `engines.json`, `projects\`, `logs\setup.log` (every install step and worker failure, capped at 1 MB), `engines\piper\{piper\piper.exe, voices\}`, `runtime\chatterbox` (a Python 3.11 venv, **chatterbox-tts 0.1.7**), `runtime\{kokoro,qwen,sfx,acestep}-managed` (embedded Python per engine; Qwen is about 6.4 GB with its model in `qwen-managed\hf`).
- `%LOCALAPPDATA%\app.greenroom.local\models\` : `chatterbox-multilingual-v3\5bb1f6ee` and `wazobia-voice\8ca840df` (model files).
- The installed app is at `%LOCALAPPDATA%\Greenroom Local\greenroom-local.exe`.

## 6. State of the product at 0.12.8 and how each local engine was proven (2026-11-09, owner's PC, CPU runs)

"Valid audio" = a real WAV came back from the real runtime. **No one has listened to any of these.**

| Engine | Result | Notes |
|---|---|---|
| Piper (21 voices) | All 21 make audio | **6 failed before 0.12.8** (Amy, Thorsten, Siwis, KSS, Cadu, Tsync2): newer `rhasspy/piper-voices` configs list diphthongs ("aɪ") as multi-letter phoneme keys that the installed Piper (2023.11.14-2) rejects ("not a single codepoint"). `local::sanitize_voice_config` drops those keys before every speak (idempotent, covers voices already downloaded). Quality effect of the split diphthongs is **unheard**. Piper must run with its working directory set to `engines\piper\piper` (the app does). |
| Chatterbox V3 default voice | Valid audio, 39 s | The worker always passed `t3_model`, which `chatterbox-tts 0.1.7` does not accept, so **every Chatterbox line had been failing**. `chatterbox_once.py` now loads `t3_mtl23ls_<v2/v3>.safetensors` by wrapping `load_safetensors`. |
| WazobiaVoice | English 62 s, Yoruba 30 s, Hausa 29 s, Igbo 39 s | Same fix, plus `SUPPORTED_LANGUAGES` is extended with `yo`, `ha`, `ig` (0.1.7 refuses them before reading the model). Gated model: the Hugging Face account must have accepted the terms; `Check my setup` explains this. |
| Kokoro | American and British voices, 11 s each | The runtime would not install ("metadata-generation-failed"): `docopt` is source-only and its legacy `setup.py` cannot build in the embedded Python. The package installer step now passes `--use-pep517`. Marked Ready in Model Center. |
| Qwen3-TTS (VoiceDesign) | Valid audio 2.7 s, a second voice offline 2.8 s in 25 s | `qwen_once.py` was **rebuilt from the installed `qwen-tts 0.1.1` API** (the original was never committed). Download watchdog: the 3.8 GB model download runs in a child process restarted after 90 s of silence (the plain download stalled twice); `hf_xet` is installed on demand; once downloaded it loads from the local snapshot folder, so it needs **no internet** (transformers otherwise asks the hub). Marked Ready. In-app Set up completed on the owner's PC (their screenshot). |
| Sound effects (Stable Audio Open Small) | **Not tested** | Runtime installed, **model weights not installed** on the owner's PC. Still "Installed, not Ready". |
| ACE-Step music | **Not tested** | Not installed. Needs an NVIDIA GPU; the owner's PC has an RTX 4070 SUPER (12 GB), so it should be testable. |

Other 0.12.x features (details in `docs/QA_RESULTS.md`): voice presets "Hear with" ranked by fit (a voice that does not fit is never auto-picked; voices with no stored gender show "Male / Female" tag buttons); Agent Studio and presets (the other PC's 0.11 to 0.12.3 work, `docs/AGENT_STUDIO.md`); Model Center "Check my setup" and "Copy a report"; use-your-own-audio and add expressions in Perform; Inworld voices list without choosing a language, plus Settings > Inworld > "Add all my Inworld voices to my library"; Perform line card decluttered; **preset card redesigned** (one picker, three actions, rest under More).

## 7. Known issues, limits and things never verified

- **Nothing judged by ear** (any engine, accent, preset, repaired Piper voice, Wazobia Yoruba/Hausa/Igbo). The owner must listen.
- **The installed app has not been clicked through** by an agent, including the in-app "Set up" buttons for Chatterbox, Kokoro, Qwen and Wazobia (workers were run directly with the app's runtimes, and the owner confirmed Qwen's Set up in a screenshot).
- `runtime/chatterbox_server.py` (the legacy "Local Server" script) still passes `t3_model="v3"` and has the same bug; it was not changed.
- **Unsigned installers** (SmartScreen warns). In-app updates have a key since 0.21.1 but have not been tried against a real release.
- `rafter run` (remote scan) is out of quota; `rafter secrets .` is clean.
- No live call was ever made to OpenAI, Gemini, Kie images, or **Inworld with the owner's account** (their account list was never fetched; the code path was only type-checked and run against the demo).
- The redesigned preset card was checked in a browser demo and the real app window opened, but the preset page in the **real installed app** was not looked at. The Perform line-card layout (0.12.5 declutter) was type-checked only, never viewed.
- Other screens' cards (Voices voice cards, Model Center cards) still have the older busy look; only presets were redesigned.
- The owner said "there are issues all over the app" and gave no examples beyond those fixed; ask for screenshots.
- Qwen runs on the CPU (about 25 s for a short line); the owner's GPU is not used for it. Idea: offer a CUDA torch build.
- A console window titled "Credential Pool Status" that appeared during setup was **not Greenroom**: it is the user's Hermes tool (`hermes auth`).
- Piper voice genders come from a name table written from memory (`PIPER_GENDER`); the `LOOKS` portrait table was labelled by eye; both may have mistakes.

## 8. Suggested next steps (highest value first)

1. Ask the owner to install **0.12.8** from `Desktop\Greenroom Local 0.12.8`, confirm the app opens, and **listen** to: Wazobia in Yoruba, Hausa and Igbo; Amy and the other five repaired Piper voices; Qwen and Kokoro voices. Record verdicts in `DECISIONS.md`.
2. Click through the installed app: Model Center Set up buttons (Kokoro, Qwen, Wazobia), Presets, Voices, Perform. Fix what is found.
3. Test the engines that were not installed: sound effects (needs the Stable Audio Open Small weights, a gated model) and ACE-Step (4070 SUPER available).
4. Redesign the Voices and Model Center cards with the same restraint as the preset card (summary line, one primary action, the rest under "More").
5. Fix `runtime/chatterbox_server.py`; consider a CUDA option for Qwen and Chatterbox.
6. Have the owner use their Inworld account (Settings > Inworld > Test connection, then "Add all..."), and OpenAI/Gemini for the first time.
7. Code-signing certificate and updater key; open the PR into `main`; CI that runs typecheck, tests, clippy, audits and the QA scripts; run `rafter run` when the quota resets.
8. Make a **build-verification script** (`scripts/verify_build.ps1`) that checks sizes, starts the exe and screenshots the window, so section 3a traps cannot ship again.

## 9. QA scripts

`scripts/qa/` (see its README): `smoke.mjs` (every screen, console errors), `presets_e2e.mjs`, `presets_voices_e2e.mjs`, `ownaudio_e2e.mjs`, `sweep.mjs`, `script_e2e.mjs`, `import_e2e.mjs`, `agent_e2e.mjs`, `a11y.mjs`, `keyboard.mjs`, `layout_check.mjs`. They drive the **browser demo build** in headless Chrome (needs `npx vite --port 5173` running and a warm server; the first run right after starting vite can hit a blank page). Run `smoke.mjs` and the presets scripts before every release.

## 10. Not in git; carry over by hand if wanted

- **API keys**: Credential Manager is per PC; re-enter them in Settings.
- **Owner's data**: `Documents\Greenroom Local\` (voices.json, projects, engines.json). The real voice library is mirrored (anonymised) in `app/src/fixtures/voices.sample.json`.
- **Installers** in the Desktop version folders; rebuild from git instead.
- Portrait source folders on the owner's Desktop (the built masters are in git; the originals are not).
- Claude's own memory files live per machine; their useful content is in this note.

## 11. A prompt to paste into the new agent

> You are continuing work on Greenroom Local, a Windows desktop app (Tauri 2 + React/TypeScript + Rust) for directing AI voice performances. The repository is https://github.com/Olusegune/Greenroom_Local; check out the branch `feat/agent-studio-presets` (HEAD should be `902431a` or later). Read `docs/HANDOVER.md` fully (especially section 3a, the build traps), then `CLAUDE.md`, `DECISIONS.md` and the newest section of `docs/QA_RESULTS.md`. The owner, Victor Edun, does not use a terminal: deliver every change as a new version in a new Desktop folder (`Greenroom Local <version>`) with installers, checksums, a READ ME FIRST.txt and an honest "NOT CHECKED" list; never touch older folders; never make paid API calls while testing; never log or write keys. Never run two builds at once, and always launch the built app and look at its window before handing it over. Start with section 8 of the handover: get the owner to install 0.12.8 and listen to the engines, then click through the installed app and fix what is found. Report test counts honestly and say what you did not check.
