"""Transcribe each new sentence and flag the ones that sound different from the script (misread numbers, dropped words).

The comparison is by pinyin without tones, so 采 heard as 踩 passes; a wrong tone is not caught.
"""
import difflib, json, os, pathlib, re, subprocess, sys
from pypinyin import lazy_pinyin

proj = pathlib.Path(sys.argv[1]).resolve()
model = pathlib.Path(os.environ["EXPLAINER_HOME"]) / "models/whisper.bin"
D = "零一二三四五六七八九"


def integer(n):
    n = int(n)
    if n < 10: return D[n]
    for size, name in ((10**8, "亿"), (10**4, "万"), (1000, "千"), (100, "百"), (10, "十")):
        if n >= size:
            head, rest = divmod(n, size)
            s = integer(head) + name
            return s + (("零" if rest < size // 10 else "") + integer(rest) if rest else "")


def norm(s):
    s = s.replace("〇", "零")
    s = re.sub(r"(\d),(?=\d{3})", r"\1", s)
    s = re.sub(r"(\d{4})(?=年|[到至]\d{4}年)", lambda m: "".join(D[int(c)] for c in m[1]), s)
    s = re.sub(r"([\d.]+)%", r"百分之\1", s)
    s = re.sub(r"(\d+)\.(\d+)", lambda m: integer(m[1]) + "点" + "".join(D[int(c)] for c in m[2]), s)
    s = re.sub(r"\d+", lambda m: integer(m[0]), s)
    return re.sub(r"[^\u4e00-\u9fffA-Za-z]", "", s).replace("一十", "十").replace("两", "二").replace("兩", "二").lower()


beats = [b for s in json.loads((proj / "timing.json").read_text())["scenes"] for b in s["beats"]]
files = [str(proj / "audio" / b["file"]) for b in beats]
new = [f for f in dict.fromkeys(files) if not pathlib.Path(f + ".txt").exists()]  # the transcript stays next to its clip
if new: subprocess.run(["whisper-cli", "-m", str(model), "-l", "zh", "-nt", "-np", "-otxt",
                "--prompt", "以下是普通话的句子。", *new], check=True, capture_output=True)
bad = 0
for b, f in zip(beats, files):
    heard = pathlib.Path(f + ".txt").read_text().strip().replace("\n", "")
    score = difflib.SequenceMatcher(None, *(lazy_pinyin(norm(x)) for x in (b["say"], heard))).ratio()
    flag = score < 0.93; bad += flag
    if score < 1: print(f"{'LISTEN' if flag else 'close '} {score:.2f} {b['start']:6.1f}s  {b['say']}\n         heard: {heard}")
print(f"{len(beats)} sentences, {len(new)} newly checked, {bad} to listen to")
