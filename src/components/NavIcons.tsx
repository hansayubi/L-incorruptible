import { QuickSettingsMenu } from "@/components/QuickSettings";

// Satu ikon di pojok PALING KANAN navbar (absolute, seperti tombol musik di pojok kiri): roda gigi → popover "Quick Settings"
// (Hide UI, Mute every sound, More Settings → /settings), lihat QuickSettings.tsx. Tombol mata "hide UI" di navbar sudah DIHAPUS
// (permintaan user): Hide UI kini ada di popover itu dan tombol Escape. Cetak & Publish ada di baris kecil di atas masthead.
export function NavIcons() {
  return (
    <div className="flex items-center gap-1">
      <QuickSettingsMenu triggerClass="text-white/85 hover:text-white hover:bg-white/10" />
    </div>
  );
}
