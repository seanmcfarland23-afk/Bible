#!/usr/bin/env python3
"""Build data/study/xref/<book>.json from OpenBible.info cross references (CC BY).
Each file: {"c:v": ["b.c.v" or "b.c.v-c2.v2", ...]} best-voted first, at most 20 per verse, negative votes dropped.
Usage: build_xref.py <cross_references.txt> <out dir>"""
import json, os, sys, collections
OSIS = "Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev".split()
def ref(s):
    b, c, v = s.split(".")
    return OSIS.index(b) + 1, int(c), int(v)
src, out = sys.argv[1:3]
per = collections.defaultdict(lambda: collections.defaultdict(list))
for line in open(src, encoding="utf-8"):
    if line.startswith("From"): continue
    p = line.rstrip("\n").split("\t")
    if len(p) < 3: continue
    votes = int(p[2])
    if votes < 0: continue
    fb, fc, fv = ref(p[0])
    t = p[1].split("-")
    tb, tc, tv = ref(t[0])
    s = f"{tb}.{tc}.{tv}"
    if len(t) > 1:
        eb, ec, ev = ref(t[1])
        s += f"-{ev}" if ec == tc and eb == tb else f"-{ec}.{ev}"
    per[fb][f"{fc}:{fv}"].append((votes, s))
os.makedirs(out, exist_ok=True)
for b, d in per.items():
    res = {k: [s for _, s in sorted(v, key=lambda x: -x[0])[:20]] for k, v in d.items()}
    json.dump(res, open(os.path.join(out, f"{b}.json"), "w"), separators=(",", ":"))
print(len(per), "books")
