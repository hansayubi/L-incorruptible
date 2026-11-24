import { access } from "./access-settings";
import { setBare } from "./bare-store";
import { setMuteAll } from "./mute-store";
import { setAutoplay } from "./autoplay-store";
import { removeBgImage } from "./bg-image";
import { setBigBenHidden, setBigBenMuted } from "./bigben-store";
import { resetClockModel } from "./clock-model";
import { resetHandMotion } from "./hand-motion";
import { resetDialFill } from "./dial-fill";
import { resetClockSize } from "./clock-size";
import { resetClockBorder } from "./clock-border";
import { resetClockOrnament } from "./clock-ornament";
import { resetGearSettings } from "./gear-settings";
import { resetClockColors } from "./clock-settings";
import { resetSecondClock } from "./second-clock";
import { resetSolarIndicator } from "./solar-indicator";
import { removeDialImage, resetDialImageSettings } from "./dial-image";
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
  resetClockModel();
  resetDialFill();
  resetClockSize();
  resetClockBorder();
  resetClockOrnament();
  resetHandMotion();
  resetGearSettings();
  resetSecondClock();
  resetSolarIndicator();
  sound.resetAll();
  access.reset();
  setBigBenHidden(false);
  setBigBenMuted(false);
  setBare(false);
  setMuteAll(false);
  setAutoplay(true);
  resetDialImageSettings();
  await removeBgImage().catch(() => {});
  await removeDialImage().catch(() => {});
}
