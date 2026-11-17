// Menandai teks placeholder "[...]" yang belum diisi di content/cv.json,
// supaya mudah terlihat di preview. Teks biasa ditampilkan apa adanya.
export function Ph({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\])/g);
  return (
    <>
      {parts.map((part, i) =>
        /^\[[^\]]+\]$/.test(part) ? (
          <span
            key={i}
            title="Belum diisi — edit content/cv.json"
            className="border border-dashed border-brass bg-brass/10 text-brass px-0.5"
          >
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}
