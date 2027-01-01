"""new_voice.py <name> "<description in Chinese>": invent a voice and save it in voices/. Downloads a 3 GB model the first time."""
import json, pathlib, sys
import numpy as np, soundfile as sf, mlx.core as mx
from mlx_audio.tts.utils import load_model

name, about = sys.argv[1:3]
home = pathlib.Path(__file__).resolve().parent.parent / "voices"
voices = json.loads((home / "voices.json").read_text())
if name in voices:
    sys.exit(f"{name} already exists")
model = load_model("mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-8bit")
mx.random.seed(7)
r = model.generate_voice_design(text=voices["text"], instruct=about, language="Chinese")
sf.write(home / f"{name}.wav", np.concatenate([np.array(x.audio, dtype=np.float32).reshape(-1) for x in r]), model.sample_rate)
voices[name] = about
(home / "voices.json").write_text(json.dumps(voices, ensure_ascii=False, indent=2) + "\n")
print(f"saved voices/{name}.wav")
