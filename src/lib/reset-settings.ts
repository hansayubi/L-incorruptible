import { access } from "./access-settings";
import { setBare } from "./bare-store";
import { removeBgImage } from "./bg-image";
import { setBigBenHidden, setBigBenMuted } from "./bigben-store";
import { resetClockColors } from "./clock-settings";
import { resetDisplay } from "./display-settings";
import { graphic } from "./graphic-settings";
import { paperPrefs } from "./paper-settings";
import { sound } from "./sound-settings";

/**
 * "Kembalikan semua ke bawaan" (Settings): tampilan, grafis (termasuk menghapus gambar latar), warna jam, suara,
 * aksesibilitas & ukuran teks, jam dinding tampil & lonceng nyala. Bawaan = pengaturan pilihan pemilik situs.
 */
export async function resetAllSettings() {
  resetDisplay();
  graphic.reset();
  paperPrefs.reset();
  resetClockColors();
  sound.resetAll();
  access.reset();
  setBigBenHidden(false);
  setBigBenMuted(false);
  setBare(false);
  await removeBgImage().catch(() => {});
}
