# Regenerates the README diagrams: python3 scripts/readme-diagrams.py docs/readme/diagrams
# Keep the weights below in sync with CATEGORY_WEIGHTS in src/lib/engine/types.ts.
import sys
O = sys.argv[1]
FONT = "font-family=\"-apple-system,'Segoe UI',Helvetica,Arial,sans-serif\""
INK, MUT, LINE, BG, CARD = "#16181c", "#5b6470", "#dfe7e2", "#f6faf7", "#ffffff"
G9, G7, G5, G3, G1 = "#14532d", "#15803d", "#22c55e", "#86efac", "#e8f7ee"

def wrap(w, h, body, title):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="{title}" {FONT}>
<defs>
  <marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="{G7}"/></marker>
  <filter id="sh" x="-10%" y="-10%" width="120%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#14532d" flood-opacity="0.08"/></filter>
  <pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.1" fill="#d7e5dc"/></pattern>
</defs>
<rect width="{w}" height="{h}" rx="22" fill="{BG}"/>
<rect width="{w}" height="{h}" rx="22" fill="url(#dots)"/>
<rect x="0.5" y="0.5" width="{w-1}" height="{h-1}" rx="21.5" fill="none" stroke="{LINE}"/>
{body}
</svg>'''

def box(x, y, w, h, title, sub="", fill=CARD, stroke=LINE, tc=INK, sc=MUT, r=14, ts=15, tag=None):
    s = f'<g filter="url(#sh)"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}"/></g>'
    cy = y + h/2 + (-(8) if sub else 5)
    s += f'<text x="{x+w/2}" y="{cy}" text-anchor="middle" font-size="{ts}" font-weight="650" fill="{tc}">{title}</text>'
    if sub:
        for i, line in enumerate(sub.split("|")):
            s += f'<text x="{x+w/2}" y="{cy+19+i*16}" text-anchor="middle" font-size="12" fill="{sc}">{line}</text>'
    return s

def arrow(x1, y1, x2, y2, dash=False):
    d = ' stroke-dasharray="5 5"' if dash else ""
    return f'<path d="M{x1} {y1} L{x2} {y2}" stroke="{G7}" stroke-width="2" fill="none" marker-end="url(#ar)"{d}/>'

def path(d, dash=False):
    dd = ' stroke-dasharray="5 5"' if dash else ""
    return f'<path d="{d}" stroke="{G7}" stroke-width="2" fill="none" marker-end="url(#ar)"{dd}/>'

def heading(x, y, t, sub=None):
    s = f'<text x="{x}" y="{y}" font-size="22" font-weight="750" fill="{INK}">{t}</text>'
    if sub: s += f'<text x="{x}" y="{y+22}" font-size="13" fill="{MUT}">{sub}</text>'
    return s

def pill(x, y, t, fill=G1, color=G9):
    w = len(t)*6.6 + 22
    return f'<rect x="{x}" y="{y}" width="{w}" height="22" rx="11" fill="{fill}"/><text x="{x+w/2}" y="{y+15}" text-anchor="middle" font-size="11.5" font-weight="600" fill="{color}">{t}</text>', w

# ---------------- 1. Architecture ----------------
W, H = 1200, 600
b = heading(40, 56, "System architecture", "From trusted sources to a ranked, personal feed")
# Sources column
b += f'<text x="40" y="118" font-size="11" font-weight="700" letter-spacing="1.5" fill="{G7}">SOURCES</text>'
srcs = [("Official APIs", "Remotive · Arbeitnow · Codeforces|Kaggle · MS Learn · CLIST"),
        ("Polite crawler", "Devpost · MLH · Unstop · GDG|robots.txt + rate limits"),
        ("Hand-checked list", "HEC · Chevening · PIAIC|ICPC · SOFTEC · ~100 entries")]
for i, (t, s) in enumerate(srcs):
    y = 132 + i*112
    b += box(40, y, 250, 92, t, s)
    b += path(f"M290 {y+46} C 330 {y+46}, 330 270, 362 270")
# Sync
b += box(366, 216, 190, 108, "Sync job", "GitHub Actions + Vercel Cron|every 6 h · 20+ sources|in parallel", fill=G1, stroke=G3)
b += arrow(556, 270, 600, 270)
b += box(604, 216, 180, 108, "Clean + trust", "dedupe by canonical URL|free / paid · deadline state|open to Pakistan")
b += arrow(784, 270, 828, 270)
# DB
b += f'''<g filter="url(#sh)"><path d="M832 232 a76 18 0 0 1 152 0 v78 a76 18 0 0 1 -152 0z" fill="{G7}"/><ellipse cx="908" cy="232" rx="76" ry="18" fill="{G5}"/></g>
<text x="908" y="282" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">Supabase</text>
<text x="908" y="300" text-anchor="middle" font-size="12" fill="#dcfce7">Postgres · RLS · Auth</text>'''
# Engine
b += arrow(908, 330, 908, 384)
b += box(800, 388, 216, 92, "Matching engine", "5 layers · eligibility first|0–100 score + reasons", fill=INK, stroke=INK, tc="#fff", sc="#b8c2bd")
# Resume -> gemini -> profile
b += f'<text x="40" y="478" font-size="11" font-weight="700" letter-spacing="1.5" fill="{G7}">USER</text>'
b += box(40, 492, 170, 72, "Resume", "PDF / DOC / DOCX|read in memory")
b += arrow(210, 528, 254, 528)
b += box(258, 492, 190, 72, "Gemini parser", "strict JSON schema|cached by text hash", fill=G1, stroke=G3)
b += arrow(448, 528, 492, 528)
b += box(496, 492, 170, 72, "Profile", "skills · goals|education · location")
b += path("M666 528 C 740 528, 740 434, 796 434")
# Outputs
b += f'<path d="M1016 434 H1032" stroke="{G7}" stroke-width="2"/><path d="M1032 367 V547" stroke="{G7}" stroke-width="2" fill="none"/>'
outs = [("Ranked feed", 344), ("Alerts", 404), ("AI insight", 464), ("Assistant", 524)]
b += f'<text x="1054" y="330" font-size="11" font-weight="700" letter-spacing="1.5" fill="{G7}">FOR THE USER</text>'
for t, y in outs:
    b += arrow(1032, y+23, 1052, y+23)
    b += f'<g filter="url(#sh)"><rect x="1054" y="{y}" width="124" height="46" rx="12" fill="{CARD}" stroke="{LINE}"/></g><circle cx="1072" cy="{y+23}" r="4" fill="{G5}"/><text x="1084" y="{y+28}" font-size="13.5" font-weight="650" fill="{INK}">{t}</text>'
b += f'<path d="M1050 434 L1050 434" />'
open(f"{O}/architecture.svg", "w").write(wrap(W, H, b, "Wayfind system architecture"))

# ---------------- 2. User flow ----------------
W, H = 1200, 300
b = heading(40, 56, "How a student uses Wayfind", "Four steps, about two minutes")
steps = [("1", "Upload resume", "Gemini fills your skills,|education and goals"),
         ("2", "Get your feed", "Every listing scored|0–100 with reasons"),
         ("3", "Ask the AI", "Why it fits, what's missing,|chat with the Assistant"),
         ("4", "Never miss it", "Alerts, saved list and|one-click calendar")]
for i, (n, t, s) in enumerate(steps):
    x = 40 + i*286
    b += f'<g filter="url(#sh)"><rect x="{x}" y="100" width="250" height="160" rx="18" fill="{CARD}" stroke="{LINE}"/></g>'
    b += f'<circle cx="{x+40}" cy="140" r="20" fill="{G7 if i==0 else G1}"/><text x="{x+40}" y="146" text-anchor="middle" font-size="16" font-weight="750" fill="{"#fff" if i==0 else G9}">{n}</text>'
    b += f'<text x="{x+24}" y="196" font-size="18" font-weight="700" fill="{INK}">{t}</text>'
    for j, line in enumerate(s.split("|")):
        b += f'<text x="{x+24}" y="{220+j*18}" font-size="13" fill="{MUT}">{line}</text>'
    if i < 3:
        b += arrow(x+254, 180, x+282, 180)
open(f"{O}/user-flow.svg", "w").write(wrap(W, H, b, "How a student uses Wayfind"))

# ---------------- 3. Matching engine ----------------
W, H = 1200, 520
b = heading(40, 56, "The matching engine", "Every user × listing pair goes through six layers")
layers = [("0", "Normalize", "“ReactJS” → React,|skills graph", None),
          ("1", "Eligibility gate", "education · location|dates · hard rules", "gate"),
          ("2", "Skills", "match depth, or gap-|closing for courses", None),
          ("3", "Domain + goals", "field, role and|career goals", None),
          ("4", "Experience", "seniority, years,|education fit", None),
          ("5", "Geography", "remote / on-site,|city, cost", None)]
x0, y0, bw, gap = 40, 110, 168, 16
for i, (n, t, s, kind) in enumerate(layers):
    x = x0 + i*(bw+gap)
    dark = kind == "gate"
    b += f'<g filter="url(#sh)"><rect x="{x}" y="{y0}" width="{bw}" height="150" rx="16" fill="{INK if dark else CARD}" stroke="{INK if dark else LINE}"/></g>'
    b += f'<text x="{x+18}" y="{y0+32}" font-size="11" font-weight="700" letter-spacing="1.5" fill="{G3 if dark else G7}">LAYER {n}</text>'
    b += f'<text x="{x+18}" y="{y0+62}" font-size="17" font-weight="700" fill="{"#fff" if dark else INK}">{t}</text>'
    for j, line in enumerate(s.split("|")):
        b += f'<text x="{x+18}" y="{y0+90+j*18}" font-size="12.5" fill="{"#b8c2bd" if dark else MUT}">{line}</text>'
    if i < 5:
        b += arrow(x+bw+1, y0+75, x+bw+gap-1, y0+75)
# gate outcomes
gx = x0 + (bw+gap)
for k, (lab, f, c) in enumerate([("eligible", G1, G9), ("conditional", "#fef3c7", "#92400e"), ("ineligible", "#fee2e2", "#991b1b")]):
    p, w = pill(gx + 6 + [0, 0, 0][k], 276 + k*28, lab, f, c); b += p
b += f'<text x="{gx}" y="372" font-size="12" fill="{MUT}">ineligible listings are dropped</text>'
# Score output
b += f'<path d="M{x0+2*(bw+gap)+bw/2} 300 H {x0+5*(bw+gap)+bw/2}" stroke="{G3}" stroke-width="2"/>'
for i in range(2, 6):
    xx = x0 + i*(bw+gap) + bw/2
    b += f'<path d="M{xx} 262 V 300" stroke="{G3}" stroke-width="2"/>'
mid = x0 + 4*(bw+gap) - gap/2
b += arrow(mid, 300, mid, 352)
b += f'<text x="{x0+2*(bw+gap)}" y="324" font-size="11" fill="{MUT}">weighted by category (see next chart)</text>'
b += f'<g filter="url(#sh)"><rect x="{mid-210}" y="356" width="420" height="124" rx="18" fill="{CARD}" stroke="{G3}"/></g>'
# score ring
cx, cy, r = mid-140, 418, 40
import math
frac = 0.88
ang = 2*math.pi*frac
ex, ey = cx + r*math.sin(ang), cy - r*math.cos(ang)
b += f'<circle cx="{cx}" cy="{cy}" r="{r}" stroke="{G1}" stroke-width="8" fill="none"/>'
b += f'<path d="M{cx} {cy-r} A{r} {r} 0 1 1 {ex:.1f} {ey:.1f}" stroke="{G5}" stroke-width="8" fill="none" stroke-linecap="round"/>'
b += f'<text x="{cx}" y="{cy+8}" text-anchor="middle" font-size="22" font-weight="800" fill="{G9}">88</text>'
b += f'<text x="{mid-78}" y="398" font-size="17" font-weight="700" fill="{INK}">Match score 0–100</text>'
b += f'<text x="{mid-78}" y="422" font-size="12.5" fill="{MUT}">+ plain-language reasons:</text>'
b += f'<text x="{mid-78}" y="442" font-size="12.5" fill="{G7}">✓ Matches 5/5 required skills</text>'
b += f'<text x="{mid-78}" y="461" font-size="12.5" fill="{G7}">✓ Open in Pakistan · Remote</text>'
open(f"{O}/matching-engine.svg", "w").write(wrap(W, H, b, "Wayfind matching engine layers"))

# ---------------- 4. Category weights ----------------
W = {"jobs": (60,12,20,8), "internships": (55,15,22,8), "research": (45,25,22,8), "hackathons": (55,30,5,10),
     "scholarships": (20,30,40,10), "competitions": (65,25,10,0), "courses": (70,15,15,0), "events": (20,45,5,30)}
names = {"competitions": "Coding contests"}
cols = [("Skills", G7, "#fff"), ("Domain", G5, "#fff"), ("Experience", G3, G9), ("Geography", "#d6e4dc", INK)]
Wd, Hd = 1200, 120 + len(W)*46 + 70
b = heading(40, 56, "What matters, per category", "Layer weights (out of 100) used by the matching engine")
lx = 40
for t, c, _ in cols:
    b += f'<rect x="{Wd-560+lx-40}" y="44" width="14" height="14" rx="4" fill="{c}"/><text x="{Wd-560+lx-20}" y="56" font-size="13" fill="{INK}">{t}</text>'
    lx += 125
bx, bwid = 200, 950
for i, (k, ws) in enumerate(W.items()):
    y = 110 + i*46
    b += f'<text x="40" y="{y+21}" font-size="14.5" font-weight="650" fill="{INK}">{names.get(k, k.capitalize())}</text>'
    x = bx
    for j, v in enumerate(ws):
        w = bwid*v/100
        if v == 0: continue
        c, tc = cols[j][1], cols[j][2]
        rx = ' rx="8"' if False else ""
        b += f'<rect x="{x:.1f}" y="{y}" width="{w-3:.1f}" height="30" rx="7" fill="{c}"/>'
        if w > 34:
            b += f'<text x="{x+(w-3)/2:.1f}" y="{y+20}" text-anchor="middle" font-size="12.5" font-weight="700" fill="{tc}">{v}</text>'
        x += w
b += f'<text x="40" y="{Hd-30}" font-size="12.5" fill="{MUT}">Skills lead for jobs, contests and courses; scholarships weigh education and experience; events weigh location; online contests and courses ignore it.</text>'
open(f"{O}/category-weights.svg", "w").write(wrap(Wd, Hd, b, "Matching weights per category"))
print("ok")
