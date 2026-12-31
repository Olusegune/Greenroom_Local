# Greenroom Local User Guide

Write a scene, give each character a voice, direct how every line is played in your own words, make takes, and export the finished audio. This guide follows the shortest path from an empty app to a finished mix.

The tour below uses screenshots of the real app (version 0.17.1, dark theme) with a finished project open. Some later sections still show older demo-build screenshots, so voice names and prices there will differ on your computer.

## Using Greenroom in your language

Choose a language from the globe button at the top of the Projects screen, or in Settings. The app reloads. Your scripts, names and voices are never translated. Some text is still shown in English.

## Tour of the app

Click a heading in the left sidebar to move between screens. With a project open the project's screens appear under its name.

| Screen | What it is for |
|---|---|
| **Projects** | Start a project from a name or a template, or open one. |
| **Script** | Type or paste the scene. Greenroom lists the characters it found, with a face and a voice picker for each. |
| **Cast** | Give each character a voice, see why it fits (or not), approve it to lock it. |
| **Perform** | Direct each line, make takes, make sound clips, play the scene. |
| **Listen** | Play each line and press a key for what you hear; get a to-do list and listening notes. |
| **Timeline** | Arrange lines, overlap dialogue, add music that dips under the voices. |
| **Export** | Choose a destination preset, measure the mix, write the audio files and reports. |
| **Agent Studio** | Describe what you want; the agent plans and works through it, stopping for your approval. |
| **Studio** | Voice rights, consent, cost and take history. |
| **History** | Go back to an earlier version of the project; make backups. |
| **Voices** | Your library, find, design and clone voices, and the Accent test. |
| **Voice metadata** | What is known about each voice and where each fact came from. |
| **Presets** | 120 starter character voices in 12 genres. |
| **Model Center / Engines** | Install local engines and choose which engine does what. |
| **SFX Studio / Voice lab** | Make and place sound effects; compare providers on the same lines. |

![Projects: start from a name or a template](screenshots/01-projects.webp)

![Script: paste a scene; characters appear on the right with a face and a voice picker](screenshots/02-script.webp)

![Cast: choose and check a voice for each character](screenshots/03-cast.webp)

![Perform: one card per line with direction, takes and the character list](screenshots/04-perform.webp)

![Listen: play each line, one key per verdict, a live to-do list](screenshots/22-listen.webp)

![Timeline: a lane per character and a row for sound clips](screenshots/05-timeline.webp)

![Export: destination presets, loudness and what to save](screenshots/06-export.webp)

![Agent Studio: brief, plan, board and approval gates](screenshots/07-agent-studio.webp)

![Studio: voice rights and consent records](screenshots/08-studio-rights.webp)

![History: earlier versions and backups](screenshots/09-history.webp)

![Voices: the library, every voice with a face and its facts](screenshots/10-voices-library.webp)

![Find a voice: pick a language and see voices from every engine](screenshots/11-voices-find.webp)

![Casting call: ready-made voices for common accents](screenshots/12-voices-casting-call.webp)

![Design a voice from a description](screenshots/13-voices-design.webp)

![Voice metadata: nothing is verified until someone listens](screenshots/14-voice-metadata.webp)

![Presets: twelve genres of starter character voices](screenshots/15-presets.webp)

![Presets in a genre, with faces only where the preset states a gender](screenshots/16-presets-film.webp)

![Model Center: install and check local engines](screenshots/17-model-center.webp)

![Engines: which engine does speech, sound, music and the Director](screenshots/18-engines.webp)

![SFX Studio: describe a sound and place it beside a line](screenshots/19-sfx-studio.webp)

![Voice lab: the same lines from each provider, rated 1 to 5](screenshots/20-voice-lab.webp)

![Help and guide inside the app](screenshots/21-help.webp)

## Light mode

In **Settings, Light mode**, Greenroom can drop blur and movement so it runs more smoothly on laptops and older computers. **Automatic** (the default) turns it on when the computer has less than 12 GB of memory or four or fewer processor threads. Progress spinners keep moving. It changes only how the screens look, not the audio.

When Light mode is on, a local Qwen3-TTS voice also leaves memory after 3 idle minutes instead of 15, so the next line after a pause takes a little longer to start.

## Updates

Greenroom looks for a newer version when it opens (switch this off in **Settings, Updates**) and when you press **Check for updates**. It never installs by itself: press **Download, install and restart**. A download that was not signed with Greenroom's update key is refused. Copies older than 0.21.1 need installing by hand once.

## 1. Start a project

Open **Projects**. Type a name and press **New project**, or start from a template (Animation story, Audio horror, Sci-fi and more).

![The Projects screen with the File, Edit, View and Help menus along the top](img/guide-1-projects.jpg)

Your work saves automatically. To come back to it later, choose **File > Open project…** (Ctrl+O) and pick it from the list.

## 2. Write the script

Open **Script**. Write one line per speaker as `NAME: what they say`. Put a direction in brackets after the name, and start a new scene with `# Scene title`. Press **Insert a sample scene** to see the format.

![The Script screen with a sample scene and the characters Greenroom found](img/guide-2-script.jpg)

Greenroom lists the characters it found on the right. Press **Done, choose voices** when you are ready.

## 3. Cast the voices

Open **Cast**. Give every character a voice from your library. **Auto-cast** can suggest a different voice for each character. Anything that downloads shows a confirmation first, and it says plainly that nothing from your project is sent.

![The Auto-cast confirmation listing the voices that will be added](img/guide-4-cast-confirm.jpg)

A voice belongs to one engine (ElevenLabs, VoiceKiller, Kie, Piper and so on), so choosing a voice also chooses the engine. Cloned, designed and library voices all work the same way here.

## 4. Direct each line, in your own words

Open **Perform**. Every line is one card: the speaker and voice, the words, a **Direction** box, quick styles, and one **Make a take** button.

![A Perform line card with written direction, quick style chips and the Make a take button](img/guide-5-perform-direction.jpg)

**Write the direction yourself.** Type how the line should be played, in plain English, up to 400 characters. For example: *Quietly furious, barely holding it together. A long beat before the last word.* You are not limited to a list of tags.

**Or click a style.** Whisper, Angry, Sad, Tired, Sarcastic, Scared, Excited, Villain, Warm and Deadpan each add a full sentence to the box. Click the style again to take it out. Whatever else you wrote stays.

**Or let the AI write it.** Press **Write it for me** (empty box) or **Expand with AI** (a few words typed). It asks for confirmation first because it uses a text model, then puts the result in the box for you to edit. Nothing is spoken until you make a take.

**Or direct the whole scene at once.** Press **Direct whole scene** at the top of Perform. The AI reads your script, including the action and stage directions, and writes a full direction for every line, following each character's feeling through the scene (when it builds, breaks, softens or is hidden). A confirmation shows the size first. Then you get a review list.

![The scene notes review: edit each direction, tick the lines to use, and lines you already directed are left alone](img/guide-8-direct-whole-scene.jpg)

Edit any direction in the list, tick the lines you want, and press **Apply**. Lines where you already wrote a direction are unticked by default. Nothing is spoken or paid for until you make a take. **Direct with AI** (the other button) still suggests short styles, sounds, speed and pauses instead.

**Reuse a good phrase.** The **Recent…** menu remembers your last eight directions.

Greenroom tells you under the box what your voice can do with the direction:

| Voice | What happens to your written direction |
|---|---|
| ElevenLabs (library, designed or cloned) | Acted on. Each sentence is sent as an acting cue before the line. |
| VoiceKiller | Acted on. Sent as a written instruction. |
| Inworld | Acted on with **Inworld TTS 2** (an English instruction in brackets) and laughs, sighs, coughs and breaths as tags. **TTS 2 Flash** does not follow written direction. Anything it cannot do is listed before you pay. See [Inworld](INWORLD.md). |
| Kie, Piper, Chatterbox, Wazobia, your own local server | These engines cannot act on written words. Greenroom says so. Use **Re-voice a recording** to perform the line yourself, or pick an ElevenLabs or VoiceKiller voice. |

**Press Ctrl+Enter** inside the Direction box to make a take without reaching for the mouse.

### Plan the performance (Director panel)

Under **Fine-tune** each line with a voice has a **Director** panel for planning rather than tagging.

![The Director panel: objective, subtext, how the feeling moves, what the body is doing, the voice itself](img/director-panel.jpg)

- **Objective and subtext:** what the character is trying to do, and what is underneath.
- **How the feeling moves:** a feeling and strength at the start of the line and at the end.
- **What the body is doing:** standing, walking, running, lifting, pushing, fighting, hurt, cold or your own description, with effort, breathlessness, fatigue and pain.
- **The voice itself:** pace, projection, tension and breathiness.

Greenroom turns the plan into at most four short plain-English sentences and adds them **after your own direction** when a take is made, and the panel shows exactly what will be added. Very high breathlessness also adds the verified out-of-breath sound. Pace multiplies the line's speed. Your script text, the chips and the Direction box are never changed, and **Clear the plan** removes it. A voice that cannot act on written words (Piper, Chatterbox, Kie and others) can only follow the pace, and the panel says so. Plans are saved with the project; older projects simply have none. They are included in the performance manifest.

**Let the AI plan the whole scene.** Press **Plan the performance** at the top of Perform. The Director (the local Qwen3 model, or Kie in the cloud) reads the script, including action lines, and for every line proposes an objective, a subtext, how the feeling moves from start to end, what the body is doing and the voice qualities, thinking about motivation, who the character is speaking to, hidden feelings and how the scene builds. A confirmation shows the size first when it uses Kie; the local Director costs nothing. You then get a review list.

![The director's performance plan: edit the objective and subtext, tick the lines, apply](img/director-plan-review.jpg)

Edit the objective and subtext, tick the lines you want and press **Apply**. Lines that already have a plan are unticked by default. Only each line's plan is written: your script, chips and Direction box are untouched, and nothing is spoken until you make a take. Long scripts go in batches of 20 lines, each sent with the whole script for context.

This is wording sent to a model that may or may not obey it. Whether the result sounds strained or breathless is for you to judge by ear.

### The Perform screen

![The redesigned Perform screen: tabs, a portrait for each character, summary tiles, a presets box and a character rail](img/perform-redesign.jpg)

Each line is a card led by its character's **portrait**. Along the top are the tabs **Quick Perform**, **Director**, **Advanced** and **Reaction Library**, then one row of AI tools (Direct with AI, Direct whole scene, Plan the performance, Script Doctor). On each card, four tiles (**Emotion**, **Delivery**, **Pace**, **Intensity**) show what is set and open the Director panel when pressed; the **Performance presets** box holds an acting preset, speed and level. On the right, **Characters** shows who speaks, with which voice, and how many of their lines have takes; press a name to jump to their first line.

### Avatars for characters

Press a character's face (on Perform, Cast or the Reaction Library) to open the **Avatar browser**: search and filter the built-in portraits, mark favourites, see recently used ones, import your own picture, get suggestions from a description, or create a custom avatar. A character's avatar and voice are separate: changing one never changes the other. Details, the rights status and what is still missing are in [Avatar library](AVATAR_LIBRARY.md). **The built-in library has 100 portraits (10 in each of ten collections), plus 22 lower-resolution previews.**

### Pictures for voices

![Choosing or making a picture for a voice](img/portrait-dialog.jpg)

Every voice has a drawn clay face. To give a voice a real picture, press its face (on Perform, Cast or Voices) and either **choose a picture** from your computer or **describe one and have it made**. The description is written for you from what the library knows (gender, and words like warm, stern or elderly in the voice's notes); it asks for a **fictional person, not a real one**, never guesses heritage from an accent or name, and you can edit it. **Make a picture** sends only that text to Kie's image model (the model page says about 8 Kie credits, about USD 0.04, per picture; Greenroom cannot see your price) after a cost sheet. The picture is cut to a square, kept small with the voice in your library, and shows on every screen that voice appears. **Go back to the drawn face** removes it. Use only pictures you have the right to use.

Making pictures uses the model id and settings from Kie's Nano Banana 2 model page (read 2026-11-08), not a reference page, and has only been run against a fake server: if Kie has changed them, the cost sheet appears and the request fails with Kie's message.

### Show: Simple, Director or Advanced

![The Show control and the Perform header](img/perform-views.jpg)

At the top of Perform, **Show** chooses how much each line card displays. **Simple** is the voice, the Direction box, quick styles, **Make a take** and playing. **Director** (the default) adds the Director panel. **Advanced** adds Fine-tune: speed, level, pause, every emotion and sound, and the exact text sent. Your choice is remembered on this computer.

### Acting presets and four interpretations

![The Director panel after choosing the Cold menace preset](img/acting-presets.jpg)

- **Start from an acting preset** in the Director panel sets the feeling, body, pace, projection, tension and breathiness for British bureaucratic sarcasm, suppressed grief, controlled anger, cold menace, quiet tenderness, frightened whisper, emotional confession, physical exhaustion, comedic deadpan, inspirational narration, cinematic documentary or childlike wonder. A preset keeps your objective and subtext. Presets that suit a character are starred (see Character profile).
- **More, Make 4 interpretations** makes the same line four ways: **Natural** (exactly as planned), **Restrained** (feeling turned down, understated), **Expressive** (a wider range) and **Intense** (pushed close to the limit of control). It shows one cost sheet for all four, keeps the take you already chose, and labels each take with its interpretation.

The preset and interpretation wording has not been judged by ear. A voice that cannot act on written words can only follow the pace, and Greenroom says so.

### Beats inside a line

![The Beats inside the line editor: a feeling, an intention, emphasis, pace and a pause for each phrase](img/beats.jpg)

A line is split at its commas and full stops into **phrases**, and each phrase can have its own feeling, intention, emphasis, pace and pause after it. Your script text is never changed: the phrase texts are only used to find the beats again, and a beat is dropped if you edit its phrase away.

There are two ways a beat reaches a voice:

- **One request with written cues** (default): the feeling is written in front of the phrase as a cue, and emphasis capitalises the key word for **Inworld** voices (Inworld documents capitals as emphasis). Pace and pause **cannot** be sent this way; the cost sheet lists them as not sent.
- **Make each phrase separately and join them**: every phrase is its own request with its own feeling and pace, and your pauses are real silence between them. It works with any voice, but it costs one request per phrase (the cost sheet shows the number), and the joins can sound different from one continuous read, so listen to them. The take's Details say it was made phrase by phrase.

**Remake one phrase.** On a take made phrase by phrase, open **Details**: each phrase is listed with its timing and a **Remake this phrase** button. It makes one request (confirmed first), joins the new phrase back between the untouched rest with your pauses, and adds the result as a **new take**; the old take is kept.

### Sound ideas from your stage directions

**Script Doctor** also lists sound ideas read from the lines of your script that are not spoken (for example "(The door slams.)" on its own line after a blank line): a door, footsteps, rain, a phone, glass and similar. Each shows the sound it would make, the stage direction it came from and the line it would sit beside. **Make this sound** is an ordinary sound clip: it confirms the cost first and is kept as a take on that line. A row straight under a spoken line is read as part of that line, as the script parser does.

### Position and distance

In **Advanced**, Fine-tune has **Position** (left to right) and **Distance** (close to far). Distance makes the voice up to 12 dB quieter and closes a low-pass from 20 kHz to 2.5 kHz, as air softens far sounds. They apply to the mix and the stems (and to that line's sound clips), not to the untouched line files. Atmosphere and music are not moved. This is a simple perspective, not a room simulation.

### Reactions for a character

On a line's sound clip, **Save to reactions** keeps it with the character. On any other line of that character, the sound box offers **Reuse a saved reaction (free)**: it uses the same clip file, makes no request and spends nothing, and the clip's provenance and rights go with it.

### Character profile and acting references

![A character profile on the Cast screen](img/char-profile.jpg)

On **Cast**, each character has a **Character profile** (their Voice DNA): timbre, accent, performance tendencies, emotional range, the acting presets that suit them, pronunciations only they use, the voice you approved for them, and acting references. It travels with a **saved cast**, so a series keeps its characters from one project to the next. If you later change the character's voice, engine or Inworld model, Greenroom warns that their identity may change.

On Perform, choose a take you approve and press **Use as acting reference**. Greenroom measures that take (words a second, pauses, level, the rough pitch and how it moves) and keeps the measurements with the character. On another line, **Match acting reference** in the Director panel sets pace, projection and the pause after from it. These are estimates to listen to and change; another voice or engine will not copy the delivery exactly.

### Compare takes

When a line has two or more takes, **Compare takes** opens them side by side. Each has a player and a waveform on one shared time scale (a longer take looks longer), and a table compares length, speaking time, pace, pauses, silence at each end, level, liveliness and rough pitch. These are measurements; which take is better is for your ears. It is the natural place to listen to the four interpretations.

### Script Doctor

![Script Doctor suggestions](img/script-doctor.jpg)

**Script Doctor** on Perform suggests breath (a long stretch with no pause, with a comma before a conjunction), pronunciation (names, abbreviations and accented words that may need a spoken form, which you supply), emphasis (the word a "not X but Y" sentence turns on, offered for Inworld voices only) and rhythm (a very long line, or sentences that are all the same length). **Nothing changes until you press Apply** on one suggestion, and the original wording is shown beside any rewrite. It has no pronunciation dictionary, so it cannot say how a name sounds: it asks you. It does not offer IPA because none of Greenroom's voice engines documents it.

### When a direction is longer than the line

A long direction in front of a few words can make a voice read the direction aloud or repeat the line (this happened on a three-word line with a 280-character direction). Greenroom now sends only as much direction as the line can carry: the first sentence is shortened if it must be, and later sentences are kept whole or left out. Perform tells you when a short line gets only part of your direction, and **Advanced** shows exactly what is sent. A new take that comes back far too slow for its words, or in several phrases, gets a **check by ear** badge.

### Sound clip checks and the technical QA report

New sound clips are checked automatically (clipping, silence, very low level, an off-centre waveform, length against what you asked, low sample rate) and show a warning badge when something is worth a look. **Export, For producers and legal, Technical QA report** writes a table of the same measurements for every file in the mix. These are measurements, not a judgement of how anything sounds.

### Fine-tune and More

![The Fine-tune panel open and the More menu showing Make 3 takes, Re-voice a recording and Add a sound clip](img/guide-6-finetune-more.jpg)

- **Fine-tune** holds the extras: situation presets (lifting something heavy, running, crying while talking), every emotion and sound chip, speed, level, pause after, and a preview of exactly what will be sent. Its title names whatever is set.
- **More** holds **Make 3 takes**, **Re-voice a recording** and **Add a sound clip** (a sneeze, a door).
- **Details** on a take shows where it came from, including the direction it was made with.

Play each take, choose **Use this one**, and press **Play the scene** to hear the whole scene. The bottom bar shows how many lines have takes and, once you have spent anything, the estimated cost so far.

### Listen, pause and stop

Everywhere you can hear something, you can also pause it and carry on from the same spot.

![Play the scene paused, with Resume and Stop in the bottom bar](img/guide-7-pause-resume.jpg)

- **Takes, voice samples and sound clips:** press the play button to start, press it again to **Pause**, and again to **Resume**. While paused a small **Stop** button ends it. Starting another sound stops the first.
- **Play the scene:** the bottom bar shows **Pause** or **Resume**, and **Stop**.
- **Listen first** on the Export screen works the same way.
- Longer players (the timeline, the picture preview, and the audio players in voice design and the Voice lab) have their own pause button.

## 5. Export

Open **Export** (or **File > Export audio…**) for a WAV mix, stems per character, a cue sheet and editor handoff files. See [Pro audio](PRO_AUDIO.md).

## Listening to your scene (Listen)

Greenroom cannot hear whether a voice sounds right; you can. **Listen** (in the sidebar, under Perform) plays each line's take and records what you hear:

| Key | Verdict | Meaning |
|---|---|---|
| **Space** | | Play or pause the line |
| **1** | Good | It sounds right |
| **2** | Wrong voice | This voice does not fit the character |
| **3** | Wrong delivery | Right voice, but the feeling, pace or manner is off |
| **4** | Glitch or repeat | A repeated word, a cut-off, a click or a strange sound |
| **Left / Right** (or **P / N**) | | Previous or next line |
| **U** | | Jump to the next line you have not heard yet |

After a verdict the next unheard line plays by itself (you can turn that off). Pressing the same verdict again takes it back. Add a short note if you like ("too cheerful for a whisper"). The **To do** list shows what needs fixing, groups "wrong voice" by character so a voice change is one decision, and links to Cast and Perform. **Save the listening notes** writes a Markdown file next to your exports. A verdict belongs to the exact take you heard: make a new take and that line shows as "not heard yet". Your verdicts are the by-ear findings the project's rules ask for; Greenroom never adds any of its own.

## Draft voices (Agent Studio)

In **Agent Studio**, tick **Let the agent choose draft voices (never approved)** and the agent can take a script all the way to takes without you: it picks voices on this PC for characters that have none, using what is stated about them (write a short paragraph under each character's name in the script and it is read). Each pick is marked **Agent's draft, not approved** on Cast, Perform and Listen and in the production report. It never approves anything and never delivers; those wait for you. Listen to the takes, then approve a voice or choose another. See [AGENT_AND_MCP.md](AGENT_AND_MCP.md).

![Cast: draft voices marked as the agent's choice](screenshots/24-cast-draft-voices.webp)

## Letting an AI agent use Greenroom (MCP)

In **Settings > Other AI agents** you can switch on a local server so another AI agent (for example Claude Desktop) can create a project from your script, plan the production from a brief and run it. It is off by default, works only on this PC and needs a token (**Copy the settings for the other program**). It can never approve a voice, spend past your limit or deliver the final export: those wait for you in this window. See [AGENT_AND_MCP.md](AGENT_AND_MCP.md).

![Settings: the MCP card](screenshots/23-settings-mcp.webp)

## Pasting a script written elsewhere

Scripts from other tools (and from AI assistants) often look like this, and Greenroom reads them as written:

```text
**SCENE 1 - THE OFFICE**
[SFX: A heavy iron door creaks open. Distant thunder.]
**MISS GRIMBLE:** (Clipped, professional) Next! Mr. Blaze, do come in.
**VENOMSPUR:** (Soft throat clearing) Yes. We noticed.
[PAUSE: 2 seconds]
```

Names, directions, scene headings, pauses and sound cues are all understood; see [SCRIPT_FORMAT.md](SCRIPT_FORMAT.md) for the full list. A sample with 4 characters and 9 sound cues is in [samples/the-wrong-department.md](samples/the-wrong-department.md).

## Sound cues from a script

A line like `[SFX: A door creaks open.]` becomes a sound cue on the line it belongs to, with no audio yet. On **Perform**, each cue has **Make this sound**, and the toolbar has **Make all N missing sounds**. Both show a cost sheet first (sounds made on this PC with Stable Audio are free). Cues at the start of a scene play before the next line, at most four seconds; others play after the line before.

## How a direction reaches the voice

A direction such as `(Soft throat clearing)` becomes short tags the engine can use (`[softly] [clears throat]`), never a long phrase, and silent stage business such as removing glasses is left out. Pace words ("fast", "deliberate") set the speed. For ElevenLabs, each line is also sent with the words of the lines before and after it so it follows on naturally. The Perform screen and the take's details show exactly what was sent. Nothing about how it sounds is claimed until you listen.

## Faces

Every voice in your library shows a face, chosen from what the voice itself states: its gender is never crossed, its age band and (for accents that point to a region) heritage narrow the choice, and a voice with no stated gender gets a robot, alien or animal. A character shows the face of its cast voice unless you describe the character yourself (Script, "Who is NAME?"). Anything you choose always wins. See [AVATARS.md](AVATARS.md).

## Menus and shortcuts

The menu bar sits along the top of the window.

| Menu | What it does |
|---|---|
| **File** | New project (Ctrl+N), Open project (Ctrl+O), Open a backup, Save (Ctrl+S), Save a backup copy (Ctrl+Shift+S), Export audio, Close project (Ctrl+W), Exit (Ctrl+Q) |
| **Edit** | Undo (Ctrl+Z), Redo (Ctrl+Shift+Z), Cut, Copy, Paste, Select all |
| **View** | Jump to Script, Cast, Perform, Timeline, Voice library, Model Center, Voice lab, Settings |
| **Help** | Help and guide, Check for updates, About |

![The File menu](img/guide-3-file-menu.jpg)

Items that need an open project are greyed out until you open one. Projects save as you work, so **Save** is there for peace of mind, and **Save a backup copy** makes a full copy you can reopen later from **File > Open a backup…**.

## Check that your voices follow direction

Open **Voice lab** and press **Written direction check**. It reads one line ten times (five written directions on ElevenLabs v4 and v3) so you can play them side by side and rate them. It shows a confirmation with the character count first, and uses the ElevenLabs key already saved in Settings. Judge by ear: the clips should sound clearly different from the no-direction baseline.

## Inworld voices

Add your Inworld Base64 credential in **Settings**, press **Test Inworld connection**, then find Inworld voices in **Voices, Find a voice** or clone one in **Voices, Clone a voice**. Pick the model in **Engines**. Inworld pricing is not known to Greenroom: enter your own price per 1,000 characters in Studio to see estimates. The full guide, with screenshots and what was and was not tested, is [Inworld](INWORLD.md).

## Keys, cost and privacy

- Keys live in the Windows Credential Manager, never in a project.
- Every paid action shows a confirmation sheet first. Offline engines are free.
- Local voices run on your computer with no internet.

## Help when something fails

- **Help and guide** in the app, or **Help > Help and guide**.
- **Settings** to check a connection or change a key.
- [Getting started](GETTING_STARTED.md) for installing local engines.


## Adding your own portraits

In the avatar browser press **Add portraits...**, choose pictures (PNG, JPEG or WebP, up to 24), adjust the cut, name each one, and say who it shows (gender, age, heritage). Tick "Use as an automatic face" and voices with no picture can use it. Pictures stay on your computer.


## Importing a script

On **Script** press **Import a script...** and choose a plain text, Markdown, Fountain, Word (.docx) or PDF file. Greenroom reads it on your computer, works out who is speaking (screenplay style names in capitals, or `NAME: line`), and shows the scenes, lines and characters before adding anything. For each character it picks up what the script says ("ADA (60s, Nigerian) ... She ..."), fills in gender, age and heritage when the script states them, and lets you edit them. Choose to replace the current script or add to its end. A scanned PDF with no selectable text cannot be read; save a text version instead.

**Read the characters with AI** (optional) asks OpenAI, Gemini or Kie to describe each character from the script. It shows a cost sheet first, then fills in only what you have not already set; you review everything.

## Choosing the AI provider

**Engines > AI Director**: Kie, OpenAI, Google Gemini or the local Director. Add the key in Settings. Pick a model or leave the default.
