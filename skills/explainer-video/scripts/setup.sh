#!/bin/bash
# Installs everything the pipeline needs into $EXPLAINER_HOME (about 5 GB, mostly models).
# Nothing goes into the system except what Homebrew already has. Safe to run again.
set -euo pipefail
source "$(dirname "$0")/env.sh"
MAC=; [ "$(uname -sm)" != "Darwin arm64" ] || MAC=1
[ "$MAC" ] || echo "Note: the built-in voice needs an Apple Silicon Mac. Elsewhere, give every sentence its own recording (see SKILL.md)."
for c in ffmpeg ffprobe node npm python3 curl whisper-cli; do
  command -v $c >/dev/null || { echo "Missing: $c. Install with: brew install ffmpeg node whisper.cpp"; exit 1; }
done
mkdir -p "$EXPLAINER_HOME/fonts" "$EXPLAINER_HOME/models"
cd "$EXPLAINER_HOME"
fetch() { [ -s "$2" ] || { curl -fsSL "$1" -o "$2.part" && mv "$2.part" "$2"; }; }
pids=()
( [ -f package.json ] || npm init -y >/dev/null
  npm i --no-fund --no-audit hyperframes@0.10.85 gsap@3.15.1 >/dev/null 2>&1
  "$HYPERFRAMES" browser ensure >/dev/null ) & pids+=($!)
( [ -x "$PY" ] || { python3 -m venv boot; boot/bin/pip -q install uv 2>/dev/null; boot/bin/uv venv -q -p 3.12 env; }
  boot/bin/uv pip install -q -p "$PY" $([ "$MAC" ] && echo mlx-audio==0.6.13) numpy soundfile pypinyin==0.55.0
  [ -z "$MAC" ] || "$PY" -c "from huggingface_hub import snapshot_download as d; d('mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit')" ) & pids+=($!)
GF=https://raw.githubusercontent.com/google/fonts/main/ofl
fetch "$GF/notosanssc/NotoSansSC%5Bwght%5D.ttf" fonts/NotoSansSC.ttf & pids+=($!)
fetch "$GF/archivo/Archivo%5Bwdth,wght%5D.ttf" fonts/Archivo.ttf & pids+=($!)
fetch https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo-q5_0.bin models/whisper.bin & pids+=($!)
for p in "${pids[@]}"; do wait "$p" || { echo "A download failed; run setup.sh again."; exit 1; }; done
echo "Ready: $EXPLAINER_HOME"
