"""review.py <project>: review.html with the current render, both covers, the upload text and the script beside its pictures.

description.txt may hold {chapters}: it becomes one "mm:ss name" line per chapter, timed from the recorded voice.
"""
import concurrent.futures as cf, html, json, pathlib, subprocess, sys

P = pathlib.Path(sys.argv[1]).resolve(); e = html.escape
S, T = (json.loads((P / f).read_text()) for f in ("script.json", "timing.json"))
age = lambda f: f.stat().st_mtime
films = [*P.glob("out/draft.mp4"), *P.glob("out/final*.mp4")]
if not films:
    sys.exit("Render a draft first")
# Renders made after the last change to the script: the sharpest final wins. If there are none, the newest render.
current = [f for f in films if age(f) > age(P / "script.json")]
film = max(current, key=lambda f: (f.stem != "draft", f.stat().st_size)) if current else max(films, key=age)
if not current:
    print(f"Note: {film.name} is older than script.json; render again before showing it")
(P / "review").mkdir(exist_ok=True)


def shot(t):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t['end'] - .45:.2f}", "-i", str(film), "-frames:v", "1",
                    "-vf", "scale=960:-1", "-q:v", "3", str(P / f"review/{t['id']}.jpg")], check=True)


with cf.ThreadPoolExecutor(4) as pool:
    list(pool.map(shot, T["scenes"]))
clock = lambda t: f"{int(t) // 60:02d}:{int(t) % 60:02d}"
parts = [(0 if not i else t["start"], s["chapter"]) for i, (s, t) in enumerate(zip(S["scenes"], T["scenes"])) if s.get("chapter")]
text = P / "description.txt"
desc = text.read_text().replace("{chapters}", "\n".join(f"{clock(t)} {n}" for t, n in parts)) if text.exists() else ""
if desc:
    (P / "out/description.txt").write_text(desc)
v = int(film.stat().st_mtime)
covers = "".join(f'<img src="out/{c}?{v}" alt="{c}">' for c in ("cover.png", "cover-4x3.png") if (P / "out" / c).exists())
rows = "".join(
    f'<article id="{e(s["id"])}"><button data-t="{t["start"]}"><img loading="lazy" src="review/{e(s["id"])}.jpg?{v}" alt="Play scene {i}"></button>'
    f'<div><h3>{i} <small>{clock(t["start"])} {e(s.get("chapter", ""))}</small></h3><p>{"<br>".join(e(b["caption"]) for b in t["beats"])}</p></div></article>'
    for i, (s, t) in enumerate(zip(S["scenes"], T["scenes"]), 1))
(P / "review.html").write_text(f'''<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Review: {e(S["title"])}</title><style>
body{{margin:0;background:#0E2238;color:#EAF1F6;font:17px/1.7 "PingFang SC","Noto Sans SC",sans-serif}}main{{max-width:1180px;margin:auto;padding:40px 24px 90px}}h1{{font-size:32px;margin:0 0 6px}}h2{{margin:56px 0 14px;font-size:24px}}.m,small{{color:#9DB3C6}}video{{width:100%;border-radius:10px;margin-top:22px;background:#000}}
article{{display:grid;grid-template-columns:minmax(0,520px) 1fr;gap:28px;padding:22px 0;border-top:1px solid #34506B}}article h3{{margin:0;font-size:18px}}article p{{margin:6px 0 0}}button{{all:unset;cursor:pointer;display:block}}button:focus-visible{{outline:3px solid #63D2C6}}button img{{width:100%;display:block;border-radius:8px}}
.c{{display:flex;gap:24px;flex-wrap:wrap}}.c img{{height:270px;max-width:100%;object-fit:contain}}pre{{white-space:pre-wrap;font:inherit;background:#1A344F;padding:20px 24px;border-radius:10px;margin:0}}@media(max-width:760px){{article{{grid-template-columns:1fr}}}}</style><main>
<h1>{e(S["title"])}</h1><div class="m">{clock(T["total"])}, {len(S["scenes"])} scenes, {film.name}. Click a picture to jump to that scene. To change something, name the scene number.</div>
<video id="v" controls preload="metadata" src="out/{film.name}?{v}"></video>
{f'<h2>Covers</h2><div class="c">{covers}</div>' if covers else ""}{f"<h2>Upload text</h2><pre>{e(desc)}</pre>" if desc else ""}<h2>Scenes</h2>{rows}</main>
<script>document.querySelectorAll("button").forEach(b=>b.onclick=()=>{{v.currentTime=+b.dataset.t+.05;v.play();v.scrollIntoView({{behavior:"smooth",block:"center"}})}})</script></html>''')
print(P / "review.html")
