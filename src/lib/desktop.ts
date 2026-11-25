// Jembatan ke aplikasi desktop (Electron, electron/preload.cjs). Di browser biasa / website online `window.desktop` tidak ada.
export type DesktopBridge = {
  platform: string;
  setTitleBar: (color: string, symbolColor: string) => void;
  onFullscreen: (cb: (on: boolean) => void) => () => void;
};

export const getDesktop = (): DesktopBridge | undefined =>
  typeof window === "undefined" ? undefined : (window as unknown as { desktop?: DesktopBridge }).desktop;
