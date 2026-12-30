/* Text preparation for the offline voice. The voice reads words through eSpeak NG's
   English rules, which stumble over Bible names, references and typography. This file
   turns text into plainly speakable English before it reaches the voice:
     VoiceText.split(text)      sentences / clauses to synthesize one at a time
     VoiceText.normalize(text)  speakable text (references, abbreviations, names...)
     VoiceText.pauseAfter(text) seconds of silence that should follow this piece
     VoiceText.prepare(text)    normalized text plus phonemes for listed names
   Names come from js/voice-lexicon.js (window.VOICE_LEXICON): American Bible
   pronunciations written in eSpeak's phoneme notation. */
(function () {
  var NUMBERED = "Samuel|Kings|Chronicles|Corinthians|Thessalonians|Timothy|Peter|John|Esdras|Maccabees|Kgs|Sam|Chr|Cor|Thess|Tim|Pet|Jn";
  var ORD = { "1": "First", "2": "Second", "3": "Third", "I": "First", "II": "Second", "III": "Third" };
  var ACRONYMS = { BSB: 1, KJV: 1, ASV: 1, WEB: 1, ESV: 1, NIV: 1, NASB: 1, NKJV: 1, RSV: 1, NRSV: 1, YLT: 1, DRA: 1, JPS: 1, GNV: 1, DBY: 1, US: 1, USA: 1, UK: 1, TV: 1, OK: 1, II: 1, III: 1, IV: 1, VI: 1, VII: 1, VIII: 1, IX: 1, XI: 1, XII: 1 };
  var TENS = { "10": "tens", "20": "twenties", "30": "thirties", "40": "forties", "50": "fifties", "60": "sixties", "70": "seventies", "80": "eighties", "90": "nineties" };
  var GREEK = { "α": "a", "β": "b", "γ": "g", "δ": "d", "ε": "e", "ζ": "z", "η": "e", "θ": "th", "ι": "i", "κ": "k", "λ": "l", "μ": "m", "ν": "n", "ξ": "x", "ο": "o", "π": "p", "ρ": "r", "σ": "s", "ς": "s", "τ": "t", "υ": "u", "φ": "ph", "χ": "ch", "ψ": "ps", "ω": "o" };

  // Pronunciations: name -> phonemes in eSpeak's English notation (the symbols the voice
  // models were trained on). prepare() swaps each listed name for a stand-in word, and
  // the voice worker swaps the stand-in's phonemes for these.
  var LEX = {}, lexRe = null, STAND_IN = "Zob";
  function setLexicon(map) {
    LEX = map || {};
    var keys = Object.keys(LEX).sort(function (a, b) { return b.length - a.length; });
    lexRe = keys.length ? new RegExp("(^|[^A-Za-z])(" + keys.join("|") + ")(?=$|[^A-Za-z])", "g") : null;
  }

  function stripMarks(t) {
    t = t.replace(/[æ]/g, "ae").replace(/[Æ]/g, "Ae").replace(/[œ]/g, "oe").replace(/[Œ]/g, "Oe").replace(/ß/g, "ss");
    t = t.replace(/[\u0370-\u03ff\u1f00-\u1fff]+/g, function (w) {
      return w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split("").map(function (c) { return GREEK[c] || ""; }).join("");
    });
    t = t.replace(/[\u0590-\u05ff\ufb1d-\ufb4f]+/g, " "); // Hebrew letters (acrostic headings)
    if (t.normalize) t = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC");
    return t;
  }

  function spellYear(a, b) { return b === "00" ? a + " hundred" : b.charAt(0) === "0" ? a + " oh " + b.charAt(1) : a + " " + b; }

  function normalize(t) {
    if (!t) return "";
    t = String(t).replace(/\s+/g, " ").trim();
    t = stripMarks(t);
    // Typography: pilcrows, brackets, footnote marks, quotes.
    t = t.replace(/[¶§†‡*{}|<>_]/g, " ").replace(/[\[\]]/g, "");
    t = t.replace(/[“”„"«»`´]/g, "").replace(/‘/g, "");
    // Apostrophes: keep them in contractions and possessives, drop the rest (quote marks,
    // and the aleph/ayin marks in Hebrew transliterations such as miqva’ot).
    t = t.replace(/([A-Za-z])[’'ʼ](?=(?:s|t|re|ve|ll|d|m)(?![A-Za-z]))/g, "$1\u0001").replace(/([sS])[’'](?![A-Za-z])/g, "$1\u0001")
      .replace(/[’'ʼʾʿ]/g, "").replace(/\u0001/g, "'");
    t = t.replace(/…/g, "...").replace(/&/g, " and ");
    // Abbreviations.
    t = t.replace(/\be\.\s?g\.,?/gi, "for example,").replace(/\bi\.\s?e\.,?/gi, "that is,").replace(/\bcf\.\s?/gi, "compare ")
      .replace(/\betc\./gi, "et cetera.").replace(/\bviz\.\s?/gi, "namely ").replace(/\blit\.\s/g, "literally, ")
      .replace(/\bvv\.\s?(?=\d)/gi, "verses ").replace(/\bv\.\s?(?=\d)/g, "verse ").replace(/\bchs\.\s?(?=\d)/gi, "chapters ").replace(/\bch(?:ap)?\.\s?(?=\d)/gi, "chapter ")
      .replace(/\bpp\.\s?(?=\d)/g, "pages ").replace(/\bp\.\s?(?=\d)/g, "page ").replace(/\b(?:ca|c)\.\s?(?=\d)/g, "about ").replace(/\bff\./g, "and following")
      .replace(/\bSt\.\s?(?=[A-Z])/g, "Saint ").replace(/\bMt\.\s?(?=[A-Z])/g, "Mount ").replace(/\bDr\.\s?(?=[A-Z])/g, "Doctor ")
      .replace(/\bMr\.\s?(?=[A-Z])/g, "Mister ").replace(/\bMrs\.\s?(?=[A-Z])/g, "Missus ").replace(/\bvol\.\s?(?=\d)/gi, "volume ")
      .replace(/\bA\.\s?D\.?(?=\s|$|[,;:)])/g, "AD").replace(/\bB\.\s?C\.?(?=\s|$|[,;:)])/g, "BC");
    // Eras and decades.
    t = t.replace(/\b(\d{1,4})\s?(BCE|BC|CE|AD)\b/g, function (m, n, e) { return n + " " + e; });
    t = t.replace(/\bBCE\b/g, "B-C-E").replace(/\bBC\b/g, "B-C").replace(/\bAD\b/g, "A-D").replace(/(\d )CE\b/g, "$1C-E");
    t = t.replace(/\b(1[1-9])(\d0)s\b/g, function (m, a, b) { return a + " " + TENS[b]; }).replace(/\b([1-9]0)s\b/g, function (m, d) { return TENS[d]; });
    t = t.replace(/\bLXX\b/g, "Septuagint").replace(/\bNT\b/g, "New Testament").replace(/\bOT\b/g, "Old Testament");
    // Numbered books: "1 Corinthians" -> "First Corinthians", "II Kings" -> "Second Kings".
    t = t.replace(new RegExp("\\b([123]|II|III)\\s+(" + NUMBERED + ")\\b", "g"), function (m, n, b) { return ORD[n] + " " + b; })
      .replace(/\bI\s+(Samuel|Kings|Chronicles|Corinthians|Thessalonians|Timothy|Peter)\b/g, "First $1");
    t = t.replace(/\b(Book|Part|Volume|Psalm) (I|II|III|IV|V|VI)\b/g, function (m, w, r) { return w + " " + (["I", "II", "III", "IV", "V", "VI"].indexOf(r) + 1); });
    // References.
    t = t.replace(/\b(Psalms?)\s+(\d+):(\d+)\s*[–\u2014-]\s*(\d+)\b/g, "$1 $2, verses $3 to $4").replace(/\b(Psalms?)\s+(\d+):(\d+)/g, "$1 $2, verse $3");
    t = t.replace(/\b(\d+):(\d+)\s*[–\u2014-]\s*(\d+):(\d+)\b/g, "chapter $1, verse $2, to chapter $3, verse $4")
      .replace(/\b(\d+):(\d+)\s*[–\u2014-]\s*(\d+)\b/g, "chapter $1, verses $2 to $3")
      .replace(/\b(\d+):(\d+)(?!\s?(?:am|pm|a\.m|p\.m))\b/gi, "chapter $1, verse $2")
      .replace(/\b(\d+)[a-c]\b(?=[,;.)\s]|$)/g, "$1");
    t = t.replace(/\b(\d+)\s*[–\u2014-]\s*(\d+)\b/g, "$1 to $2");
    t = t.replace(/(verses?|chapters?) (\d+(?: to \d+)?)((?:, \d+(?: to \d+)?)*),? and (\d+)/g, "$1 $2$3 and $4");
    // Years read as years: 1611 -> "16 11".
    t = t.replace(/(^|[^\d,.:])(1[1-9])(\d\d)(?![\d,]\d)/g, function (m, p, a, b) { return p + spellYear(a, b); });
    // Capitals used for emphasis (LORD, GOD, I AM, inscriptions) read as ordinary words.
    t = t.replace(/\b[A-Z][A-Z']*[A-Z]\b/g, function (w) { return ACRONYMS[w] ? w : w.charAt(0) + w.slice(1).toLowerCase(); });
    // Dashes, parentheses and other pause marks.
    t = t.replace(/\s*(\u2014|–|--)\s*/g, ", ").replace(/\s+-\s+/g, ", ");
    t = t.replace(/\s*\)\s*$/, "").replace(/\s*\(\s*/g, ", ").replace(/\s*\)\s*/g, ", ");
    t = t.replace(/\s*\/\s*/g, " or ");
    // Tidy the punctuation the steps above may have doubled.
    t = t.replace(/\s+([,.;:!?])/g, "$1").replace(/([,;:])(\s*[,;:])+/g, "$1").replace(/[,;:]\s*([.!?])/g, "$1").replace(/([.!?])\s*,/g, "$1")
      .replace(/^[\s,;:.]+/, "").replace(/\s+/g, " ").trim();
    if (t && !/[.!?,;:]$/.test(t)) t += ".";
    return t;
  }

  // Text and phonemes for the voice: {text, ipa: [phonemes for each stand-in, in order]}.
  function prepare(raw) {
    var t = normalize(raw), ipa = [];
    if (lexRe && t.indexOf(STAND_IN) < 0) t = t.replace(lexRe, function (m, pre, w) { ipa.push(LEX[w]); return pre + STAND_IN; });
    return { text: t, ipa: ipa };
  }

  // Split text into pieces the voice reads one at a time: whole sentences, with long
  // sentences broken at the strongest clause boundary so the first piece starts quickly.
  var ABBR = /(?:\b(?:e\.g|i\.e|cf|etc|viz|vv|v|ch|chs|chap|pp|p|ca|c|ff|St|Mt|Dr|Mr|Mrs|Gen|Ex|Lev|Deut|Matt|Mk|Lk|Jn|Rom|Cor|Gal|Eph|Phil|Col|Heb|Rev|lit|vol|no|A\.D|B\.C|[A-Z])\.)$/;
  function sentencesOf(t) {
    var out = [], start = 0, re = /[.!?]+["”’')\]]*(?=\s+["“‘(\[]?[A-Z0-9])/g, m;
    while ((m = re.exec(t))) {
      var end = m.index + m[0].length, piece = t.slice(start, end);
      if (m[0].charAt(0) === "." && m[0].length === 1 && ABBR.test(piece)) continue;
      out.push(piece.trim()); start = end;
    }
    if (start < t.length && t.slice(start).trim()) out.push(t.slice(start).trim());
    return out;
  }
  function breakLong(s, max) {
    if (s.length <= max) return [s];
    var best = -1, bestScore = -1, i, c, mid = s.length / 2;
    for (i = 30; i < s.length - 30; i++) {
      c = s.charAt(i);
      if (c !== ";" && c !== ":" && c !== "," && c !== "\u2014" && c !== "–") continue;
      if (s.charAt(i + 1) !== " " && c !== "\u2014") continue;
      var w = c === ";" ? 3 : c === ":" ? 2.5 : c === "\u2014" || c === "–" ? 2 : 1;
      if (c === "," && /^\s*(and|but|for|so|yet|because|when|while|which|who|that|then|though|although|until|since|where)\b/i.test(s.slice(i + 1, i + 12))) w = 1.6;
      var score = w * (1 - Math.abs(i - mid) / s.length);
      if (score > bestScore) { bestScore = score; best = i; }
    }
    if (best < 0) { best = s.lastIndexOf(" ", Math.min(s.length - 20, max)); if (best < 20) return [s]; }
    var a = s.slice(0, best + 1).trim(), b = s.slice(best + 1).trim();
    return breakLong(a, max).concat(breakLong(b, max));
  }
  function split(t) {
    t = String(t || "").replace(/\s+/g, " ").trim();
    if (!t) return [];
    var res = [];
    sentencesOf(t).forEach(function (s) {
      // Very short sentences ride along with the one before ("Amen.", "A Psalm of David.").
      var last = res[res.length - 1];
      if (last && (last.length < 28 || s.length < 14) && last.length + s.length < 200 && /[.!?]["”’')\]]*$/.test(last)) { res[res.length - 1] = last + " " + s; return; }
      res.push(s);
    });
    var out = [];
    res.forEach(function (s) { breakLong(s, 230).forEach(function (x) { if (x) out.push(x); }); });
    return out;
  }

  // Silence after a piece, in seconds. "\n" at the end marks the end of a verse or paragraph.
  function pauseAfter(raw) {
    var t = String(raw || ""), para = /\n\s*$/.test(t);
    t = t.trim();
    if (!t) return 0;
    if (/^[^.!?;:,]{1,80}$/.test(t) || /, chapter \d+\.$/.test(t)) return 0.6; // a heading or title
    var end = t.replace(/["“”’'‘)\]\s]+$/, "").slice(-1);
    var p = end === "." || end === "!" || end === "?" ? 0.28 : end === ";" || end === ":" ? 0.16 : end === "," ? 0.08 : 0.2;
    return para ? p + (p >= 0.28 ? 0.2 : 0.06) : p;
  }

  window.VoiceText = { normalize: normalize, prepare: prepare, split: split, STAND_IN: STAND_IN, pauseAfter: pauseAfter, setLexicon: setLexicon, get LEXICON() { return LEX; } };
  if (window.VOICE_LEXICON) setLexicon(window.VOICE_LEXICON);
})();
