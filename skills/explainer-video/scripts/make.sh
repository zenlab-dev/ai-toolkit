#!/bin/bash
# make.sh <project> <step> [names]
#   all      voice, check and stills: everything needed after the script changed
#   voice    record new sentences, then transcribe them and flag misreadings
#   check    build, then test layout, overflow, contrast and runtime
#   stills   one still per sentence, on contact sheets, in out/stills
#   look     the last moment of the named scenes only, in out/look; seconds instead of minutes
#   part     render from the first named scene to the last one, with sound, to out/part.mp4
#   covers   out/cover.png (16:9) and out/cover-4x3.png, from the first cover scene
#   draft    quick render to out/draft.mp4
#   final    out/final.mp4, both covers, out/captions.srt; SIZE=4k or SIZE=2k writes a sharper final-4k.mp4 or final-2k.mp4
#   review   review.html: the current render (the sharpest final, or else the draft), covers, upload text, and the script beside its pictures
# The theme comes from script.json; THEME=ledger make.sh ... tries another one.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; source "$HERE/env.sh"
[ $# -ge 2 ] && [ -d "$1" ] || { sed -n 2,13p "$0"; exit 1; }
P="$(cd "$1" && pwd)"; STEP="$2"; shift 2; mkdir -p "$P/out"
[ -x "$PY" ] && [ -x "$HYPERFRAMES" ] || { echo "Run $HERE/setup.sh first"; exit 1; }

mix() {
  # Stereo first: a mono file gains 3 dB when the encoder doubles it. -16 LUFS; optional music.mp3 in the project ducks under it.
  local out="$P/audio/mix.wav" with=voice
  [ ! -f "$P/music.mp3" ] || with=music
  [ "$out" -nt "$P/audio/narration.wav" ] && [ "$(cat "$P/audio/mix.txt" 2>/dev/null)" = $with ] && { [ $with = voice ] || [ "$out" -nt "$P/music.mp3" ]; } && return
  if [ -f "$P/music.mp3" ]; then
    ffmpeg -v error -y -i "$P/audio/narration.wav" -stream_loop -1 -i "$P/music.mp3" -filter_complex \
      "[0]aresample=48000,asplit[a][k];[1]aresample=48000,volume=0.16[m];[m][k]sidechaincompress=threshold=0.03:ratio=6:release=500[d];[a][d]amix=duration=first:normalize=0,aformat=channel_layouts=stereo,loudnorm=I=-16:TP=-1.5" -ar 48000 "$out"
  else
    ffmpeg -v error -y -i "$P/audio/narration.wav" -af aformat=channel_layouts=stereo,loudnorm=I=-16:TP=-1.5 -ar 48000 "$out"
  fi
  echo $with > "$P/audio/mix.txt"
}
build() { [ -f "$P/timing.json" ] || { echo "Run the voice step first"; exit 1; }; mix; node "$HERE/build.mjs" "$P" ${THEME:-}; }
# Times from timing.json: every sentence's end, the last moment of the named scenes, or their start and end.
times() { python3 -I - "$P/timing.json" "$@" <<'PYEOF'
import json, sys
s = json.load(open(sys.argv[1]))["scenes"]; what, names = sys.argv[2], sys.argv[3:]
if missing := set(names) - {x["id"] for x in s}: sys.exit(f"No scene {', '.join(missing)}. Have: {' '.join(x['id'] for x in s)}")
if what != "every" and not names: sys.exit("Name one or more scenes")
pick = [x for x in s if x["id"] in names]
print({"every": lambda: ",".join(str(round(b["end"] - .05, 2)) for x in s for b in x["beats"]),
       "last": lambda: ",".join(str(round(x["end"] - .5, 2)) for x in pick),
       "span": lambda: f"--start {pick[0]['start']} --end {pick[-1]['end']}"}[what]())
PYEOF
}
snap() { rm -rf "$1"; "$HYPERFRAMES" snapshot "$P" --at "$2" --no-end -o "$1"; }
voice() { "$PY" "$HERE/voice.py" "$P"; "$PY" "$HERE/check_voice.py" "$P"; }
check() { "$HYPERFRAMES" check "$P" --at "$(times every)"; }
covers() {
  local chrome; chrome="$(ls "$EXPLAINER_HOME"/hyperframes/chrome/chrome-headless-shell/*/*/chrome-headless-shell | head -1)"
  for c in cover:1920 cover-4x3:1440; do
    [ -f "$P/${c%:*}.html" ] || continue
    "$chrome" --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=4000 --window-size="${c#*:},1080" --screenshot="$P/out/${c%:*}.png" "file://$P/${c%:*}.html" 2>/dev/null
  done
}
# The layout test and the stills read the same build, so they run side by side.
test_and_stills() {
  check > "$P/out/check.log" 2>&1 & local pid=$! bad=0
  snap "$P/out/stills" "$(times every)" || bad=1
  wait $pid || bad=1
  cat "$P/out/check.log"; return $bad
}
captions() { python3 -I - "$P" <<'PYEOF'
import json, sys
p = sys.argv[1]
def f(t): ms = round(t * 1000); return "%02d:%02d:%02d,%03d" % (ms // 3600000, ms // 60000 % 60, ms // 1000 % 60, ms % 1000)
b = [b for s in json.load(open(p + "/timing.json"))["scenes"] for b in s["beats"]]
open(p + "/out/captions.srt", "w").write("\n".join(f"{i}\n{f(x['start'])} --> {f(x['end'])}\n{x['caption']}\n" for i, x in enumerate(b, 1)))
PYEOF
}

case "$STEP" in
  all)    voice; build; test_and_stills ;;
  voice)  voice ;;
  check)  build; check ;;
  stills) build; snap "$P/out/stills" "$(times every)" ;;
  look)   at="$(times last "$@")"; build; snap "$P/out/look" "$at" ;;
  part)   span="$(times span "$@")"; build; "$HYPERFRAMES" render "$P" -q draft --quiet $span -o "$P/out/part.mp4" ;;
  covers) build; covers ;;
  draft)  build; "$HYPERFRAMES" render "$P" -q draft --quiet -o "$P/out/draft.mp4" ;;
  final)
    case "${SIZE:-1080p}" in
      1080p) size=1080p; name=final ;; 2k|2K|1440p) size=1440p; name=final-2k ;; 4k|4K) size=4k; name=final-4k ;;
      *) echo "SIZE is 1080p, 2k or 4k"; exit 1 ;;
    esac
    build; covers; captions; "$HYPERFRAMES" render "$P" -q delivery --quiet --resolution $size -o "$P/out/$name.mp4"
    echo "Before publishing: play $name.mp4 from start to end with sound, and check every figure against its source, basis and date." ;;
  review) python3 -I "$HERE/review.py" "$P" ;;
  *) sed -n 2,13p "$0"; exit 1 ;;
esac
