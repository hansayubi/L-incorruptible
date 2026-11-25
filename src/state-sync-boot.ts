// Diimpor PERTAMA di main.tsx. Di mode dev (admin) menunggu sinkron pengaturan browser (Edge ⇄ Electron) selesai sebelum
// modul lain membaca localStorage. Di build online `import.meta.env.DEV` = false → seluruh isi file ini terbuang.
if (import.meta.env.DEV) {
  const { initStateSync } = await import("./lib/state-sync");
  await initStateSync();
}
export {};
