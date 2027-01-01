---
name: explainer-video
description: Make a narrated Chinese explainer video (16:9, for Bilibili or YouTube) from a finished script, data and optional photos or clips. Use when asked to cut, edit, produce or restyle an explainer, finance or data video, or to turn an article or analysis into a video. Covers voice, captions, animation, render and checks. It does not research or write the content.
---

# Explainer video

The video is rendered from code, not cut on a timeline. One file, `script.json`, holds the words, the numbers and the choice of layout per scene. Everything else is generated from it, so a changed sentence or number is a re-run, not a re-edit.

```
script.json -> voice.py -> one clip per sentence + timing.json
            -> build.mjs + theme -> index.html -> HyperFrames (Chrome + ffmpeg) -> final.mp4
```

Captions and animations take their times from the sentence clips. Never type a time by hand.

## Boundary with content

Facts, analysis and wording come in as input. Do not add a number, a claim or a source that the input does not have; ask for it. Every figure on screen needs a source in the scene's `note`. If two figures on one chart are measured differently, say so in the note.

## Steps

`S` is this skill's folder; `P` is a project folder holding `script.json` and `assets/`, kept outside the skill. Every step is `bash $S/scripts/make.sh P <step>`.

1. First time on a machine: `bash $S/scripts/setup.sh`. Requirements are in `README.md`.
2. Copy `examples/coffee` to `P` and rewrite `script.json`.
3. `all` records the voice, transcribes it, tests the layout and takes one still per sentence. Listen to each sentence marked `LISTEN`; if it is misread, change its `say` text. Errors from the check must be fixed. `nested_structure_needs_subcomposition` and `timeline_track_too_dense` concern the editor view and can be ignored.
4. Look at the contact sheets in `P/out/stills`. The check does not see ugly: look for crowding, large gaps, uneven boxes and things shown before they are spoken.
5. After a fix, `look <scene> <scene>` shows only those scenes, and `part <first> <last>` renders that stretch with sound. Run `all` once more before the draft.
6. `draft`, then `review`: a page with the video, covers, upload text and the script beside its pictures. Open it for the user. They can name a scene by its number.
7. After their approval, `final` writes `final.mp4`, `cover.png` (16:9), `cover-4x3.png` and `captions.srt`. The size is 1080p unless you set it: `SIZE=4k` writes `final-4k.mp4`, `SIZE=2k` writes `final-2k.mp4`. Text, charts and SVG drawings gain real detail; photos and clips only as much as the originals hold. An 8.5-minute film took 18 minutes in 4K and 9 in 2K on an M5 Mac, so run it in the background. For Bilibili use 4K: uploaders report that exactly 2560x1440 is shown only as 1080P (posts from 2020 to 2024, not an official rule).
8. Any change after approval, even one word, means `all`, then `final` again, then `review`, which also updates the chapter times in the upload text.

Only changed sentences are recorded and transcribed again, so repeat runs are short. A full render takes a few minutes for a few minutes of film; collect the user's changes and render once. Render one video at a time: on a 10-core Mac, pieces rendered side by side were no faster.

`P/description.txt` is the upload text: title, description, tags and form settings. `{chapters}` in it becomes the list of chapter times. Keep the chapter times, how the figures were measured, the sources and the disclaimers in the description.

## Writing script.json

- One sentence per `narration` entry, 8 to 25 characters. Each entry is a beat, counted from 0 inside its scene. Visual items carry `"beat": n` and appear when that sentence starts.
- Numbers need two texts: `{"say": "二十七点九美元", "show": "27.9 美元"}`. Spell out years, decimals, percentages and English abbreviations in `say`. `pause` sets the silence after a sentence in seconds.
- `*word*` in on-screen text is the highlight. One per scene.
- One idea per scene, 5 to 15 seconds. Something on screen should change with each sentence.
- Do not put the narration on screen again; captions already show it.

| layout | for | fields |
| --- | --- | --- |
| `cover` | opening, closing | `kicker`, `title` (list of lines, up to 8 characters each; 6 with `art`), `sub`, `art` (a 16:9 picture whose subject is on the right) |
| `number` | one key figure | `value` (string), `unit`, `facts[{value,label,tone,beat}]` |
| `bars` | comparing 2 to 4 things | `unit`, `items[{label,value,display,tone,beat}]` |
| `columns` | up to 12 years or cases | `items[{label,value,display,tone,beat,delay}]`, `spots`, `limit` |
| `pair` | two measures over the same years | `topLabel`, `bottomLabel`, `topBeat`, `bottomBeat`, `items[{label,top,topShow,bottom,bottomShow}]`, `spots` |
| `line` | a long series, or two | `points[{value,label,mark,place,beat}]`, `label` and `also[{label,values,beat}]` for a second line, `pins[{at,value,label,place,beat}]` between points, `limit`, `min`, `max` |
| `bridge` | how a total is built up or used up | `items[{label,value,display,total,from,tone,beat,delay}]`; `total` stands on zero, `from: 0` starts a new stack |
| `donut` | shares of a whole | `items[{label,value,display,tone,beat}]`, `center{value,label}` |
| `heat` | outcomes for two assumptions | `corner`, `rows`, `cols`, `cells`, `digits`, `limit` and `limitBeat` (cells at or above it light up) |
| `table` | facts on 2 or 3 things side by side | `cols`, `rows[{label,cells,tone,beat,delay}]`, up to 7 rows |
| `flow` | 2 to 4 steps, or cards side by side | `nodes[{icon,title,text,tone,beat,delay}]`, `arrows: false` when they are not a sequence |
| `list` | 2 to 4 questions or points | `items[{title,text,beat}]` |
| `quote` | one sentence that must land | `lines`, and `icon` or `picture` beside them |
| `media` | the user's photo or clip, or a drawing | `src`, `label`, `source` (leave it out for your own drawing), `trim` (s), `focus` ("70% 40%"), `zoomFrom`, `zoomTo` |

`limit` is a dashed threshold, one or a list: `{value,label,beat,x}` (`x`: left edge of the label in percent). `spots` frames the column being talked about: `[{index,span,beat}]`. `place` is `above`, `below`, `left` or `right` of the dot. Icons: barrel, drop, coins, chart, person, search, refresh, cart, gauge, tag, layers.

Top-level `"logo": "assets/logo.svg"` puts a logo in the header and on the covers. It must read on a dark ground. It is for the series' own mark. Leave a company's logo out unless its legal notice allows it or the user has written consent; many forbid it. Name the company in text, use your own drawing, and say on the closing card that you are not connected to it.

`"chapter": "储量"` on the first scene of each part turns the line at the bottom into a progress bar with named parts; 5 to 9 parts, 2 to 4 characters each, and the first scene needs one. Top-level `"mascot": "assets/cup.svg"` is a small drawing that walks along it (groups with class `foot-l` and `foot-r` step). The bar in the picture cannot be clicked. `review` writes the same parts with their times to `out/description.txt`; the user can enter them as chapters on the video site.

Prefer a chart or a drawing to text: `list` is the last resort, and two text scenes in a row is one too many. Do not put different units on one axis; index them to 100 or use `pair`.

All body layouts take `heading` and `note`. `tone` is `hot` (the point of the chart), `quiet` or `accent`. Bars and columns start at zero and take positive values only. `line` starts at zero unless `min` is set; say so in the note when it is.

A new layout is one function in `scripts/build.mjs` plus its CSS in `scripts/base.css`. Animate only through `from`, `rise` and `wipe`, never with timers, CSS animations or random values: frames are rendered out of order.

## Wording that viewers notice

- Title and opening say what the video is about, in the words a viewer would search for. Open with facts, not with an assumption of your own.
- Show the basic facts side by side first (`table`), then explain, then compare or conclude.
- If a result depends on an assumption, show a low, a middle and a high case.
- Close with what to watch: at most three points, the most important first and marked `hot`.
- Market figures carry their date on screen. Ask which closing day to use, and recalculate everything that depends on the price.
- Avoid stock phrases such as "接下来我会盯三件事". Say "需要关注的重点".
- No labels about how a picture was made, and no personal details about the user, unless they ask for them or the platform or the law requires it.

## Look

`"theme"` in script.json, or `THEME=ledger make.sh ...` to try another:

- `ledger`: light, annual-report calm.
- `poster`: white, heavy black type, cobalt.
- `tide`: deep blue night version. The default.

A theme is one short file of colours in `themes/`. Keep one theme for a whole series. In China red means up and green means down, so do not use red or green for anything else on a price chart.

## Voice

Qwen3-TTS 1.7B, running locally, Apache 2.0. Set `voice.name`, and `gap` or `sceneGap` for the pauses. Keep one voice for a series. Three male voices come with the skill. They were generated from written descriptions, not copied from a person:

- `storyteller`: full, with ups and downs. The default.
- `tech-reviewer`: cool and brisk.
- `news-anchor`: crisp and formal. Listen to 归母, which the check misheard.

Before recording a whole script in another voice, give the user short audio samples, not videos. To invent one: `source $S/scripts/env.sh; $PY $S/scripts/new_voice.py <name> "<description in Chinese>"`. The model's built-in speakers also work, through `voice.speaker` and `voice.style` (`Serena` is female, `Aiden` male); that downloads another 3 GB. Clone a real voice only from a recording of the user, or of someone who agreed to it.

To use the user's own voice, give each sentence a recording: `{"say": "...", "file": "rec/01.m4a"}`. Timing, captions and the check work the same way.

The check compares by pronunciation without tones. It catches wrong numbers and dropped words, not a wrong tone or an odd pause, so someone should listen to the draft once.

There are no sound effects. Music is optional: put a licensed `music.mp3` in the project and it ducks under the voice.

## Before publishing

Rules for every video:

- The user uploads. Never submit or post for them.
- Ask the user to play the final file from start to end with sound. Stills, samples and the voice check do not replace that. If only parts were watched, say so.
- This skill does not verify figures. Before publishing, each one needs checking against its source: the value, how it is measured, and its date. Say who checked them, or that nobody has.
- Upload forms change. Describe what to choose, not a fixed path: the closest category the form offers, and whichever option declares AI-generated content. If the form differs from the upload text, follow the form and correct the text. Keep the AI voice line on the closing card.
- Choose tags from this video's topic. Sites fill in tags of their own, so check the list on every upload and remove what does not fit. Do not reuse the last video's list unchanged.
- Use `cover.png` where the form asks for 16:9 and `cover-4x3.png` where it asks for 4:3.
- Captions are already in the picture. A separate caption track (`captions.srt`) and the site's own chapters are optional; the description has the times as well.
- Keep the "不构成投资建议" line on finance videos, and avoid price targets and buy or sell calls.
- Use only footage and music the user has the right to use. Mark AI-made pictures as AI, above all ones that look like archive photos.

Seen on Bilibili in one upload, January 2027. Use it as a hint and check the form:

- No 商业财经 or 投资理财 sub-category was visible in the category list, so 知识 was chosen for a company analysis.
- The AI declaration was worded "含AI生成内容".
- The form had filled in 生活记录, 摄影 and 记录 as tags for a finance video. They were replaced with the company, the method and the market.
- 更多设置 held both the separate captions and the chapter editor (编辑章节).
