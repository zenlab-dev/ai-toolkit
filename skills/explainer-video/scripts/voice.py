"""script.json -> audio/<hash>.wav per sentence, audio/narration.wav, timing.json.

A sentence is re-recorded only when its text, voice or style changes.
"""
import hashlib, json, pathlib, subprocess, sys
import numpy as np, soundfile as sf

proj = pathlib.Path(sys.argv[1]).resolve()
script = json.loads((proj / "script.json").read_text())
voice = {"name": "storyteller", "speaker": "", "style": "", "gap": 0.28, "sceneGap": 0.7, "lead": 0.5, **script.get("voice", {})}
out = proj / "audio"; out.mkdir(exist_ok=True)
# A named voice is one saved clip in voices/ that every sentence copies; a speaker is one built into the other model.
MODEL = f"mlx-community/Qwen3-TTS-12Hz-1.7B-{'CustomVoice' if voice['speaker'] else 'Base'}-8bit"
home = pathlib.Path(__file__).resolve().parent.parent / "voices"
ref = home / f"{voice['name']}.wav"
if not voice["speaker"] and not ref.exists():
    sys.exit(f"No voice {voice['name']}. Available: {', '.join(sorted(p.stem for p in home.glob('*.wav')))}")
ref_text = json.loads((home / "voices.json").read_text())["text"]
model = None


def trim(a, sr):
    """Cut leading and trailing silence, keep 40 ms of air."""
    loud = np.where(np.abs(a) > 0.012)[0]
    if not len(loud):
        sys.exit("A sentence came out silent; change its wording and run again.")
    pad = int(sr * 0.04)
    return a[max(0, loud[0] - pad): loud[-1] + pad * 3]


def own(src):
    """A recording of your own in place of the made voice: "file" on a narration entry."""
    f = out / f"own-{hashlib.sha1((proj / src).read_bytes()).hexdigest()[:12]}.wav"
    if not f.exists():
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(proj / src), "-ac", "1", "-ar", "24000", str(f)], check=True)
        a, rate = sf.read(f, dtype="float32"); sf.write(f, trim(a, rate), rate)
    return f


def speak(text):
    global model
    key = hashlib.sha1(json.dumps([MODEL, voice["speaker"] or voice["name"], voice["style"], text]).encode()).hexdigest()[:12]
    f = out / f"{key}.wav"
    if not f.exists():
        import mlx.core as mx
        if model is None:
            from mlx_audio.tts.utils import load_model
            model = load_model(MODEL)
        mx.random.seed(7)
        if voice["speaker"]:
            r = list(model.generate_custom_voice(text=text, speaker=voice["speaker"], language="Chinese",
                                                 instruct=voice["style"] or None))
        else:
            r = list(model.generate(text=text, ref_audio=str(ref), ref_text=ref_text, lang_code="chinese"))
        a = np.concatenate([np.array(x.audio, dtype=np.float32).reshape(-1) for x in r])
        sf.write(f, trim(a, model.sample_rate), model.sample_rate)
        print("recorded", f.name, text, flush=True)
    return f


t, parts, scenes, sr = voice["lead"], [], [], None
for s in script["scenes"]:
    start, beats = t - (voice["lead"] if not scenes else 0), []
    for line in s["narration"]:
        line = {"say": line} if isinstance(line, str) else line
        f = own(line["file"]) if line.get("file") else speak(line["say"]); a, sr = sf.read(f, dtype="float32")
        beats.append({"start": round(t, 3), "end": round(t + len(a) / sr, 3),
                      "caption": line.get("show", line["say"]), "say": line["say"], "file": f.name})
        parts.append((t, a)); t += len(a) / sr + line.get("pause", voice["gap"])
    t += s.get("hold", voice["sceneGap"]) - voice["gap"]
    scenes.append({"id": s["id"], "start": round(start, 3), "end": round(t, 3), "beats": beats})
total = round(t + 1.6, 2)  # the closing card needs time to be read
scenes[-1]["end"] = total
mix = np.zeros(int(total * sr) + sr, dtype=np.float32)
for at, a in parts:
    i = int(at * sr); mix[i:i + len(a)] += a
sf.write(out / "narration.wav", mix[: int(total * sr)], sr)
(proj / "timing.json").write_text(json.dumps({"total": total, "scenes": scenes}, ensure_ascii=False, indent=1))
print(f"{total}s, {len(parts)} sentences, {len(scenes)} scenes")
