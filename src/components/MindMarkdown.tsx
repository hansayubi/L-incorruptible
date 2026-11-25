import { Fragment, useMemo, type ReactNode } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

// Renderer isi catatan Mind Palace (privat/dev). Parser blok berbasis baris + parser inline, tanpa library markdown.
// Sintaks: @title/@subtitle, # … ###### , > kutipan, - daftar, tabel pipa, ``` kode ```, $$ math $$, **b** *i* ~~s~~ ==hl== `kode` $m$,
// rujukan [^n] + definisi "[^n]: isi" (dikumpulkan di akhir), dan [[tautan]] (data-link → klik membuka catatan).

type Block =
  | { t: "title" | "subtitle"; text: string }
  | { t: "h"; level: number; text: string }
  | { t: "quote"; lines: string[] }
  | { t: "list"; items: string[] }
  | { t: "table"; head: string[]; rows: string[][] }
  | { t: "code"; lang: string; code: string }
  | { t: "math"; tex: string }
  | { t: "p"; text: string }
  | { t: "gap" };

const cells = (line: string) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
const isSep = (l: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l) && l.includes("-");

function parseBlocks(text: string): { blocks: Block[]; notes: { n: string; text: string }[] } {
  const lines = text.split("\n");
  const blocks: Block[] = [];
  const notes: { n: string; text: string }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fn = /^\[\^([^\]]+)\]:\s?(.*)$/.exec(line);
    if (fn) {
      notes.push({ n: fn[1], text: fn[2] });
      continue;
    }
    if (line.startsWith("```")) {
      const lang = line.slice(3).trim();
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) buf.push(lines[i++]);
      blocks.push({ t: "code", lang, code: buf.join("\n") });
      continue;
    }
    if (line.trim() === "$$") {
      const buf: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== "$$") buf.push(lines[i++]);
      blocks.push({ t: "math", tex: buf.join("\n") });
      continue;
    }
    if (!line.trim()) {
      blocks.push({ t: "gap" });
      continue;
    }
    if (line.startsWith("@title ")) blocks.push({ t: "title", text: line.slice(7) });
    else if (line.startsWith("@subtitle ")) blocks.push({ t: "subtitle", text: line.slice(10) });
    else if (/^#{1,6} /.test(line)) {
      const level = /^#+/.exec(line)![0].length;
      blocks.push({ t: "h", level, text: line.slice(level + 1) });
    } else if (line.startsWith(">")) {
      const buf = [line.replace(/^>\s?/, "")];
      while (i + 1 < lines.length && lines[i + 1].startsWith(">")) buf.push(lines[++i].replace(/^>\s?/, ""));
      blocks.push({ t: "quote", lines: buf });
    } else if (line.startsWith("- ")) {
      const items = [line.slice(2)];
      while (i + 1 < lines.length && lines[i + 1].startsWith("- ")) items.push(lines[++i].slice(2));
      blocks.push({ t: "list", items });
    } else if (line.includes("|") && i + 1 < lines.length && isSep(lines[i + 1])) {
      const head = cells(line);
      i++;
      const rows: string[][] = [];
      while (i + 1 < lines.length && lines[i + 1].includes("|") && lines[i + 1].trim()) rows.push(cells(lines[++i]));
      blocks.push({ t: "table", head, rows });
    } else blocks.push({ t: "p", text: line });
  }
  return { blocks, notes };
}

// Urutan penting: kode & math dulu (isinya tidak boleh diparse lagi), lalu tautan/rujukan, lalu gaya.
const INLINE =
  /(`[^`\n]+`|\$[^$\n]+\$|\[\[[^\]\n]+\]\]|\[\^[^\]\n]+\]|\*\*[^*\n]+\*\*|~~[^~\n]+~~|==[^=\n]+==|\*[^*\n]+\*)/g;

function Inline({ text, resolve }: { text: string; resolve: (title: string) => string | undefined }): ReactNode {
  return (
    <>
      {text.split(INLINE).map((part, i) => {
        if (!part) return null;
        if (part.startsWith("`")) return <code key={i} className="md-code">{part.slice(1, -1)}</code>;
        if (part.startsWith("$") && part.length > 2) {
          const html = katex.renderToString(part.slice(1, -1), { throwOnError: false });
          return <span key={i} dangerouslySetInnerHTML={{ __html: html }} />;
        }
        if (part.startsWith("[[")) {
          const title = part.slice(2, -2).trim();
          const id = resolve(title);
          return id ? (
            <button key={i} type="button" className="text-brass underline decoration-dotted" data-link={id}>{title}</button>
          ) : (
            <span key={i} className="italic text-umber">[[{title}]]</span>
          );
        }
        if (part.startsWith("[^")) {
          const n = part.slice(2, -1);
          return (
            <sup key={i}>
              <a href={`#md-fn-${n}`} id={`md-ref-${n}`} className="md-fnref">{n}</a>
            </sup>
          );
        }
        if (part.startsWith("**")) return <strong key={i}><Inline text={part.slice(2, -2)} resolve={resolve} /></strong>;
        if (part.startsWith("~~")) return <del key={i} className="md-strike"><Inline text={part.slice(2, -2)} resolve={resolve} /></del>;
        if (part.startsWith("==")) return <mark key={i} className="md-mark"><Inline text={part.slice(2, -2)} resolve={resolve} /></mark>;
        if (part.startsWith("*") && part.length > 2) return <em key={i}><Inline text={part.slice(1, -1)} resolve={resolve} /></em>;
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

const HEAD_CLASS = ["", "md-h1", "md-h2", "md-h3", "md-h4", "md-h5", "md-h6"];

export function MindMarkdown({ text, resolve }: { text: string; resolve: (title: string) => string | undefined }) {
  const { blocks, notes } = useMemo(() => parseBlocks(text), [text]);
  const inl = (s: string) => <Inline text={s} resolve={resolve} />;
  return (
    <div className="md-body">
      {blocks.map((b, i) => {
        switch (b.t) {
          case "gap":
            return <div key={i} className="h-3" />;
          case "title":
            return <h1 key={i} className="md-title">{inl(b.text)}</h1>;
          case "subtitle":
            return <p key={i} className="md-subtitle">{inl(b.text)}</p>;
          case "h": {
            const Tag = `h${b.level}` as "h1";
            return <Tag key={i} className={HEAD_CLASS[b.level]}>{inl(b.text)}</Tag>;
          }
          case "quote":
            return (
              <blockquote key={i} className="md-quote">
                {b.lines.map((l, j) => <p key={j}>{inl(l)}</p>)}
              </blockquote>
            );
          case "list":
            return (
              <ul key={i} className="md-list">
                {b.items.map((it, j) => <li key={j}>{inl(it)}</li>)}
              </ul>
            );
          case "table":
            return (
              <div key={i} className="md-table-wrap">
                <table className="md-table">
                  <thead>
                    <tr>{b.head.map((c, j) => <th key={j}>{inl(c)}</th>)}</tr>
                  </thead>
                  <tbody>
                    {b.rows.map((r, j) => (
                      <tr key={j}>{r.map((c, k) => <td key={k}>{inl(c)}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "code":
            return (
              <pre key={i} className="md-pre">
                {b.lang && <span className="md-lang">{b.lang}</span>}
                <code>{b.code}</code>
              </pre>
            );
          case "math":
            return (
              <div key={i} className="md-math" dangerouslySetInnerHTML={{ __html: katex.renderToString(b.tex, { displayMode: true, throwOnError: false }) }} />
            );
          default:
            return <p key={i} className="leading-relaxed">{inl(b.text)}</p>;
        }
      })}
      {notes.length > 0 && (
        <ol className="md-footnotes">
          {notes.map((n) => (
            <li key={n.n} id={`md-fn-${n.n}`} value={Number(n.n) || undefined}>
              {inl(n.text)} <a href={`#md-ref-${n.n}`} className="md-fnref">↩</a>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
