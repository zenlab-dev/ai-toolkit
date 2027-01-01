# explainer-video

A Claude Code skill that turns a finished script into a narrated explainer video in Chinese (1080p, 2K or 4K), with captions, animated charts, covers and a chapter bar. You bring the content; the skill does the voice, the pictures and the editing.

## Install

1. Get the repo and copy this folder into your Claude skills folder:
   ```
   git clone https://github.com/zenlab-dev/ai-toolkit
   mkdir -p ~/.claude/skills
   cp -r ai-toolkit/skills/explainer-video ~/.claude/skills/
   ```
   To use it in one project only, copy it to that project's `.claude/skills/` instead.
2. `brew install ffmpeg node whisper.cpp`
3. `bash ~/.claude/skills/explainer-video/scripts/setup.sh` downloads about 5 GB into `~/.local/share/explainer-video`. Set `EXPLAINER_HOME` to put it elsewhere.

Then ask Claude: "Make an explainer video from this script."

The built-in voice needs a Mac with Apple Silicon. It was tested on one with 16 GB of memory. On other systems the rest should work with your own recordings, but that has not been tested.

To try it without Claude:

```
cp -r examples/coffee ~/coffee
bash scripts/make.sh ~/coffee all
bash scripts/make.sh ~/coffee draft
bash scripts/make.sh ~/coffee review
SIZE=4k bash scripts/make.sh ~/coffee final
```

## How a video is made

There is no timeline and no manual cutting. `script.json` holds the sentences, the numbers and a layout for each scene; the rest is generated from it.

| Job | How | Tool |
| --- | --- | --- |
| Voice | one clip per sentence, on your machine | Qwen3-TTS through mlx-audio |
| Cutting and timing | the length of each clip sets when captions, charts and scenes appear | `voice.py` |
| Misreading check | each clip is transcribed and compared with the script by pronunciation | whisper.cpp, pypinyin |
| Pictures and charts | web page layouts, three colour themes | HTML, CSS, SVG |
| Motion | every chart moves when its sentence starts | GSAP |
| Render | Chrome draws each frame, ffmpeg joins frames and sound | HyperFrames |
| Sound | loudness set to -16 LUFS; your own music can play quietly under the voice | ffmpeg |

It uses no sound effects, stock footage or AI-made pictures, and no online service once the setup is done.

## Licences

This skill is under the MIT licence of its repo. HyperFrames and Qwen3-TTS are Apache 2.0, mlx-audio is MIT, and the fonts Noto Sans SC and Archivo are under the Open Font License. GSAP has its own free licence: https://gsap.com/standard-license. Setup downloads them; none are in this folder. The three voices in `voices/` were generated from written descriptions.
