import profileJson from "../../content/profile.json";
import hobbiesJson from "../../content/hobbies.json";
import learningJson from "../../content/learning.json";
import timelineJson from "../../content/timeline.json";
import type { Hobby, Profile, TimelineYear } from "./types";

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

const hobbies = hobbiesJson as Hobby[];

export function getHobbies(): Hobby[] {
  return hobbies;
}

export function getHobby(slug: string | undefined): Hobby | undefined {
  return hobbies.find((h) => h.slug === slug);
}

// Halaman belajar (/learning/:slug), struktur sama dengan halaman hobi.
const learning = learningJson as Hobby[];

export function getLearningPages(): Hobby[] {
  return learning;
}

export function getLearningPage(slug: string | undefined): Hobby | undefined {
  return learning.find((h) => h.slug === slug);
}
