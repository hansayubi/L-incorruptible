// Fungsi murni pemformat teks Mind Palace (dipakai menu klik kanan editor). Tanpa DOM: (teks, seleksi) → (teks, seleksi).
export type Edit = { text: string; start: number; end: number };

export type LevelId = "title" | "subtitle" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "quote" | "plain";
export type InlineId = "bold" | "italic" | "strike" | "highlight" | "code";

const LEVEL_PREFIX: Record<Exclude<LevelId, "plain">, string> = {
  title: "@title ",
  subtitle: "@subtitle ",
  h1: "# ",
  h2: "## ",
  h3: "### ",
  h4: "#### ",
  h5: "##### ",
  h6: "###### ",
  quote: "> ",
};
// Awalan dicocokkan dari yang terpanjang agar "###### " tidak terbaca sebagai "# ".
const PREFIX_RE = /^(@title |@subtitle |#{1,6} |> )/;

const INLINE_MARK: Record<InlineId, string> = { bold: "**", italic: "*", strike: "~~", highlight: "==", code: "`" };

/** Batas baris yang memuat seleksi [start, end]. */
function lineRange(text: string, start: number, end: number): [number, number] {
  const a = text.lastIndexOf("\n", start - 1) + 1;
  const nl = text.indexOf("\n", end);
  return [a, nl === -1 ? text.length : nl];
}

/** Pasang/lepas level pada setiap baris yang tersentuh seleksi. Memilih level yang sama lagi = lepas. */
export function applyLevel(text: string, start: number, end: number, level: LevelId): Edit {
  const [a, b] = lineRange(text, start, end);
  const lines = text.slice(a, b).split("\n");
  const want = level === "plain" ? "" : LEVEL_PREFIX[level];
  const allSame = want !== "" && lines.every((l) => l.startsWith(want));
  const out = lines.map((l) => {
    const stripped = l.replace(PREFIX_RE, "");
    return allSame || want === "" ? stripped : want + stripped;
  });
  const joined = out.join("\n");
  const next = text.slice(0, a) + joined + text.slice(b);
  return { text: next, start: a, end: a + joined.length };
}

/** Bungkus seleksi dengan penanda inline (toggle). Tanpa seleksi: sisip penanda kosong, kursor di tengah. */
export function applyInline(text: string, start: number, end: number, kind: InlineId): Edit {
  const m = INLINE_MARK[kind];
  const sel = text.slice(start, end);
  // sudah terbungkus di dalam seleksi → lepas
  if (sel.length >= m.length * 2 && sel.startsWith(m) && sel.endsWith(m)) {
    const inner = sel.slice(m.length, sel.length - m.length);
    return { text: text.slice(0, start) + inner + text.slice(end), start, end: start + inner.length };
  }
  // penanda tepat di luar seleksi → lepas
  if (text.slice(start - m.length, start) === m && text.slice(end, end + m.length) === m && start !== end) {
    return {
      text: text.slice(0, start - m.length) + sel + text.slice(end + m.length),
      start: start - m.length,
      end: end - m.length,
    };
  }
  const next = text.slice(0, start) + m + sel + m + text.slice(end);
  return start === end ? { text: next, start: start + m.length, end: start + m.length } : { text: next, start: start + m.length, end: end + m.length };
}

/** Bungkus baris terpilih dengan pagar (``` atau $$). Tanpa isi: pagar kosong, kursor di dalam. */
export function applyFence(text: string, start: number, end: number, fence: "```" | "$$"): Edit {
  const [a, b] = lineRange(text, start, end);
  const body = text.slice(a, b);
  const next = `${text.slice(0, a)}${fence}\n${body}\n${fence}${text.slice(b)}`;
  const s = a + fence.length + 1;
  return { text: next, start: s, end: s + body.length };
}

/** Sisip tabel 3×3 di bawah baris kursor; "Kolom 1" terpilih. */
export function insertTable(text: string, start: number, end: number): Edit {
  const [, b] = lineRange(text, start, end);
  const tpl = ["| Kolom 1 | Kolom 2 | Kolom 3 |", "|---|---|---|", "|  |  |  |", "|  |  |  |"].join("\n");
  const next = `${text.slice(0, b)}\n${tpl}${text.slice(b)}`;
  const s = b + 1 + 2;
  return { text: next, start: s, end: s + "Kolom 1".length };
}

/** Sisip rujukan [^n] di kursor + definisi kosong di akhir catatan (kursor pindah ke definisi). */
export function insertFootnote(text: string, start: number, end: number): Edit {
  const used = [...text.matchAll(/\[\^(\d+)\]/g)].map((m) => Number(m[1]));
  const n = (used.length ? Math.max(...used) : 0) + 1;
  const ref = `[^${n}]`;
  const withRef = text.slice(0, end) + ref + text.slice(end);
  const tail = withRef.endsWith("\n") || withRef === "" ? "" : "\n";
  const def = `${tail}\n[^${n}]: `;
  const next = withRef + def;
  return { text: next, start: next.length, end: next.length };
}
