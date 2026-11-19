// Mengubah data Google Calendar & Tasks (CalendarFeed) menjadi agenda per hari untuk CalendarPage.
// Kunci hari = tengah malam UTC dari tanggal WIB (sama dengan cara CalendarPage menyimpan tanggal).
import { wibDate, wibParts } from "./server-time";
import type { CalendarFeed } from "./types";

export type AgendaItem = {
  key: string;
  kind: "event" | "task";
  title: string;
  allDay: boolean;
  /** menit sejak tengah malam WIB (acara berjam) */
  startMin?: number;
  endMin?: number;
  /** "09:00–10:30" */
  time?: string;
  done?: boolean;
  location?: string;
  source?: string;
  /** hari besar Islam (tab Hijriah): major = hari raya / libur nasional, minor = peringatan */
  tone?: "major" | "minor";
  /** judul berbahasa Arab */
  rtl?: boolean;
};

export type Agenda = Map<number, AgendaItem[]>;

const DAY = 86_400_000;
const WIB_OFFSET = 7 * 3_600_000;

const keyOfDate = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const hm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(Math.round(min % 60)).padStart(2, "0")}`;

/** Rentang hari kalender [startKey, endKey) → rentang waktu sebenarnya (ISO) untuk diminta ke server. */
export function rangeToIso(startKey: number, endKey: number) {
  return { from: new Date(startKey - WIB_OFFSET).toISOString(), to: new Date(endKey - WIB_OFFSET).toISOString() };
}

export function buildAgenda(feed: CalendarFeed): Agenda {
  const map: Agenda = new Map();
  const push = (k: number, item: AgendaItem) => {
    const list = map.get(k);
    if (list) list.push(item);
    else map.set(k, [item]);
  };

  for (const e of feed.events) {
    if (e.allDay) {
      // seharian (bisa beberapa hari): akhir eksklusif
      const s = keyOfDate(e.start);
      const end = Math.max(keyOfDate(e.end), s + DAY);
      for (let k = s; k < end && k - s < 60 * DAY; k += DAY) {
        push(k, { key: `${e.id}-${k}`, kind: "event", title: e.title, allDay: true, location: e.location, source: e.calendar });
      }
      continue;
    }
    const start = Date.parse(e.start);
    const end = Date.parse(e.end);
    const sd = wibDate(start);
    const ed = wibDate(Math.max(start, end - 1));
    const sp = wibParts(start);
    const ep = wibParts(end);
    const startMin = sp.h * 60 + sp.m;
    const sameDay = sd.y === ed.y && sd.m === ed.m && sd.d === ed.d;
    const endMin = sameDay ? Math.max(startMin + 15, ep.h * 60 + ep.m || 24 * 60) : 24 * 60;
    push(Date.UTC(sd.y, sd.m, sd.d), {
      key: e.id,
      kind: "event",
      title: e.title,
      allDay: false,
      startMin,
      endMin,
      time: `${hm(startMin)}–${sameDay ? hm(endMin === 24 * 60 ? 0 : endMin) : "…"}`,
      location: e.location,
      source: e.calendar,
    });
  }

  for (const t of feed.tasks) {
    push(keyOfDate(t.due), { key: `task-${t.id}`, kind: "task", title: t.title, allDay: true, done: t.done, source: t.list });
  }

  // urutan: seharian & tugas dulu, lalu menurut jam
  for (const list of map.values()) {
    list.sort((a, b) => (a.allDay === b.allDay ? (a.startMin ?? 0) - (b.startMin ?? 0) : a.allDay ? -1 : 1));
  }
  return map;
}

/** Keterangan lengkap untuk tooltip. */
export function describe(item: AgendaItem): string {
  return [item.kind === "task" ? (item.done ? "☑" : "☐") : "", item.time, item.title, item.location && `@ ${item.location}`, item.source && `(${item.source})`]
    .filter(Boolean)
    .join(" ");
}

/** Bagi acara berjam yang bertumpuk ke beberapa lajur (kiri→kanan). */
export function layoutLanes(items: AgendaItem[]): { item: AgendaItem; lane: number; lanes: number }[] {
  const timed = items.filter((i) => !i.allDay).sort((a, b) => a.startMin! - b.startMin!);
  const laneEnds: number[] = [];
  const placed = timed.map((item) => {
    let lane = laneEnds.findIndex((end) => end <= item.startMin!);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = item.endMin!;
    return { item, lane };
  });
  const lanes = Math.max(1, laneEnds.length);
  return placed.map((p) => ({ ...p, lanes }));
}
