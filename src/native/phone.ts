import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { Alert } from '../domain/alerts';

/** Everything the app asks of Android. The preview has a stand-in (src/preview/). */
export interface Phone {
  /** Replaces every scheduled alert with this list. */
  setAlerts(alerts: Alert[]): Promise<void>;
  /** Whether Android lets the app show alerts now. */
  canAlert(): Promise<boolean>;
  /** Asks for permission, or opens Android's own settings page when it was refused before. */
  askToAlert(): Promise<boolean>;
  /** Schedules a sample alert for a few seconds from now. */
  testAlert(): Promise<void>;
  /** Android's battery page for this app. */
  openBatterySettings(): Promise<void>;
  /** Called with the item's id when its alert is tapped. */
  onAlertTap(open: (itemId: string) => void): () => void;
  /** Saves a file where the person picks; false when they cancel. */
  saveFile(name: string, text: string): Promise<boolean>;
}

interface AlertsPlugin {
  sync(o: { alerts: Alert[] }): Promise<void>;
  status(): Promise<{ granted: boolean }>;
  request(): Promise<{ granted: boolean }>;
  test(): Promise<void>;
  battery(): Promise<void>;
  addListener(event: 'tap', fn: (e: { itemId: string }) => void): Promise<PluginListenerHandle>;
}
interface FilesPlugin {
  begin(): Promise<void>;
  append(o: { text: string }): Promise<void>;
  save(o: { name: string }): Promise<{ saved: boolean }>;
}

const CHUNK = 500_000;

export function androidPhone(): Phone {
  const alerts = registerPlugin<AlertsPlugin>('Alerts');
  const files = registerPlugin<FilesPlugin>('Files');
  return {
    setAlerts: (list) => alerts.sync({ alerts: list }),
    canAlert: async () => (await alerts.status()).granted,
    askToAlert: async () => (await alerts.request()).granted,
    testAlert: () => alerts.test(),
    openBatterySettings: () => alerts.battery(),
    onAlertTap(open) {
      const handle = alerts.addListener('tap', (e) => open(e.itemId));
      return () => void handle.then((h) => h.remove());
    },
    async saveFile(name, text) {
      // In pieces: photos make this too large for one call, and Android keeps a pending call in memory.
      await files.begin();
      for (let i = 0; i < text.length; i += CHUNK) await files.append({ text: text.slice(i, i + CHUNK) });
      return (await files.save({ name })).saved;
    },
  };
}

export const onAndroid = () => Capacitor.getPlatform() === 'android';
