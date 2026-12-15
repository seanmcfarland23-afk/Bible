#!/usr/bin/env python3
"""Write data/study/manifest.json describing the offline study packs."""
import json, os
root = "data/study"
def size(paths): return sum(os.path.getsize(os.path.join(root, p)) for p in paths)
packs = []
w = [f"words/{b}.json" for b in range(1, 67)] + ["lexicon-greek.json", "lexicon-hebrew.json"]
packs.append({"id": "words", "name": "Greek and Hebrew words with lexicon", "credit": "STEPBible.org / Tyndale House Cambridge (CC BY 4.0); Strong's via Open Scriptures", "files": w, "bytes": size(w)})
x = [f"xref/{b}.json" for b in range(1, 67) if os.path.exists(f"{root}/xref/{b}.json")]
packs.append({"id": "xref", "name": "Cross-references", "credit": "OpenBible.info (CC BY)", "files": x, "bytes": size(x)})
idx = json.load(open(f"{root}/commentary/index.json"))
comms = []
for c in idx:
    files = [f"commentary/{c['code']}/{b}.json" for b in c["coverage"] if os.path.exists(f"{root}/commentary/{c['code']}/{b}.json")]
    comms.append({"code": c["code"], "name": c["name"], "author": c["author"], "years": c.get("years", ""), "license": c.get("license", ""),
                  "coverage": [int(f.split("/")[-1][:-5]) for f in files], "bytes": size(files),
                  "sizes": {f.split("/")[-1][:-5]: os.path.getsize(f"{root}/{f}") for f in files}})
json.dump({"v": 1, "packs": packs, "commentaries": comms}, open(f"{root}/manifest.json", "w"), ensure_ascii=False, separators=(",", ":"))
for p in packs: print(p["id"], p["bytes"] // 1048576, "MB")
for c in comms: print(c["code"], c["bytes"] // 1048576, "MB", len(c["coverage"]))
