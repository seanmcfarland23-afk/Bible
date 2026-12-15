#!/usr/bin/env python3
"""Build data/bible/<CODE>/<n>.json from public-domain sources.

n is the canonical book number 1-66 (Genesis=1 ... Revelation=66).
Each file: [[verse1, verse2, ...], ...] one list per chapter, "" for a missing verse.

Usage: build_bible.py <scrollmapper formats/json dir> <eng-web.usfx.xml> <prebuilt dir with BRENTON/ WMTH/> <out dir>
"""
import json, os, re, sys, html
import xml.etree.ElementTree as ET

CANON = ["Genesis","Exodus","Leviticus","Numbers","Deuteronomy","Joshua","Judges","Ruth","1 Samuel","2 Samuel",
 "1 Kings","2 Kings","1 Chronicles","2 Chronicles","Ezra","Nehemiah","Esther","Job","Psalms","Proverbs",
 "Ecclesiastes","Song of Solomon","Isaiah","Jeremiah","Lamentations","Ezekiel","Daniel","Hosea","Joel","Amos",
 "Obadiah","Jonah","Micah","Nahum","Habakkuk","Zephaniah","Haggai","Zechariah","Malachi",
 "Matthew","Mark","Luke","John","Acts","Romans","1 Corinthians","2 Corinthians","Galatians","Ephesians",
 "Philippians","Colossians","1 Thessalonians","2 Thessalonians","1 Timothy","2 Timothy","Titus","Philemon",
 "Hebrews","James","1 Peter","2 Peter","1 John","2 John","3 John","Jude","Revelation"]
USFM = "GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split()

def norm_name(n):
    n = re.sub(r"^III ", "3 ", n); n = re.sub(r"^II ", "2 ", n); n = re.sub(r"^I ", "1 ", n)
    return {"Revelation of John": "Revelation"}.get(n, n)

def clean(t):
    t = html.unescape(t or "")
    t = re.sub(r"<[^>]+>", "", t)
    t = t.replace("¶", "")
    t = re.sub(r"\s+", " ", t).strip()
    return t

def write(out, code, n, chapters):
    d = os.path.join(out, code); os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, f"{n}.json"), "w", encoding="utf-8") as f:
        json.dump(chapters, f, ensure_ascii=False, separators=(",", ":"))

FIX = {
    # scrollmapper's Darby joins "God" to the word before it ("ofGod")
    "DBY": [(r"([a-z])God", r"\1 God")],
    # scrollmapper's JPS substitutes HaShem / G-d / L-rd; the 1917 edition prints LORD / God / Lord
    # HaShem stands for "the LORD" (article absorbed) except after O/the/my etc.
    "JPS": [(r"\b(O|the|The|my|thy|his|our|your|their) HaShem", r"\1 LORD"),
            (r"(^|[.:;!?][\u2019\u201d'\"]? |[\u201c\u2018'\"(])HaShem", r"\1The LORD"),
            (r"HaShem", "the LORD"), (r"G-d", "God"), (r"L-rd", "Lord")],
}

def from_scrollmapper(path, code, out):
    data = json.load(open(path, encoding="utf-8"))
    fixes = FIX.get(code, [])
    seen = 0
    for b in data["books"]:
        name = norm_name(b["name"])
        if name not in CANON: continue  # deuterocanon etc. not in the 66-book plan
        n = CANON.index(name) + 1
        chs = []
        for c in b["chapters"]:
            vs = []
            for v in c["verses"]:
                i = int(v["verse"])
                while len(vs) < i: vs.append("")
                t = clean(v["text"])
                for a, b in fixes: t = re.sub(a, b, t)
                vs[i - 1] = t
            cn = int(c["chapter"])
            while len(chs) < cn: chs.append([])
            chs[cn - 1] = vs
        write(out, code, n, chs); seen += 1
    return seen

def from_usfx(path, code, out):
    root = ET.parse(path).getroot()
    seen = 0
    for book in root.iter("book"):
        bid = book.get("id")
        if bid not in USFM: continue
        n = USFM.index(bid) + 1
        chs, cur, buf = [], None, []
        state = {"c": 0, "v": 0, "title": ""}
        def flush():
            if state["v"]:
                ch = chs[state["c"] - 1]
                while len(ch) < state["v"]: ch.append("")
                ch[state["v"] - 1] = re.sub(r"\s+", " ", "".join(buf)).strip()
            buf.clear()
        def walk(el, skip=False):
            for child in el:
                tag = child.tag
                if tag == "c":
                    flush(); state["v"] = 0; state["c"] = int(child.get("id")); 
                    while len(chs) < state["c"]: chs.append([])
                elif tag == "v":
                    flush(); state["v"] = int(re.match(r"\d+", child.get("id")).group())
                    if state["title"]:
                        buf.append(state["title"] + " "); state["title"] = ""
                elif tag == "d":
                    state["title"] = re.sub(r"\s+", " ", "".join(t for t in child.itertext())).strip()
                elif tag == "ve":
                    flush(); state["v"] = 0
                elif tag in ("f", "x", "id", "ide", "h", "toc", "fig", "rem", "periph", "s", "ms", "cp"):
                    pass  # footnotes, cross-refs, headings: not verse text
                else:
                    if child.text and state["v"]: buf.append(child.text)
                    walk(child)
                    if tag in ("p", "q", "b", "qs", "li"):
                        if state["v"]: buf.append(" ")
                if child.tail and state["v"] and tag not in ("c",):
                    buf.append(child.tail)
        walk(book); flush()
        write(out, code, n, chs); seen += 1
    return seen

def copy_prebuilt(src, code, out):
    seen = 0
    for fn in os.listdir(src):
        if fn.endswith(".json"):
            write(out, code, int(fn[:-5]), json.load(open(os.path.join(src, fn), encoding="utf-8"))); seen += 1
    return seen

if __name__ == "__main__":
    sm, web, pre, out = sys.argv[1:5]
    for code, fn in [("BSB","BSB"),("KJV","KJV"),("ASV","ASV"),("YLT","YLT"),("DBY","Darby"),
                     ("DRA","DRC"),("GNV","Geneva1599"),("JPS","JPS")]:
        print(code, from_scrollmapper(os.path.join(sm, fn + ".json"), code, out))
    print("WEB", from_usfx(web, "WEB", out))
    print("LXX", copy_prebuilt(os.path.join(pre, "BRENTON"), "LXX", out))
    print("WMTH", copy_prebuilt(os.path.join(pre, "WMTH"), "WMTH", out))
