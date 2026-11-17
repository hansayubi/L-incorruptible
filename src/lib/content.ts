import profileJson from "../../content/profile.json";
import timelineJson from "../../content/timeline.json";
import type { Profile, TimelineYear } from "./types";

// Konten publik: ikut di-commit ke git, dibundel saat build, dan tampil di website online.
// Saat dev, menyimpan dari halaman admin menulis ulang file JSON → Vite memuat ulang otomatis.
const profile = profileJson as Profile;
const timeline = [...(timelineJson as TimelineYear[])].sort((a, b) => a.year - b.year);

export function getProfile(): Profile {
  return profile;
}

export function getTimeline(): TimelineYear[] {
  return timeline;
}
