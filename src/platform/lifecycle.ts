// The only folder that may call Capacitor.
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

export function watchLifecycle(handlers: {
  onPause(): void;
  onResume(): void;
  onExit(): Promise<void>;
}): () => void {
  const onVisibility = (): void => (document.hidden ? handlers.onPause() : handlers.onResume());
  const onPageHide = (): void => handlers.onPause();
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onPageHide);

  const back = Capacitor.isNativePlatform()
    ? CapacitorApp.addListener('backButton', () => {
        // Package 11 replaces this with the pause menu.
        void handlers.onExit().finally(() => CapacitorApp.exitApp());
      })
    : null;

  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onPageHide);
    void back?.then((listener) => listener.remove());
  };
}
