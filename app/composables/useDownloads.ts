import { getSavedPacks, registerOffline, removePack, savePack } from "~/utils/offline";

export function useDownloads() {
  const saved = useState<string[]>("completed-downloads", () => []);
  const progress = useState<Record<string, { loaded: number; total: number }>>("download-progress", () => ({}));
  const error = useState<string>("download-error", () => "");
  const ready = useState<boolean>("offline-ready", () => false);

  async function init() {
    try {
      ready.value = await registerOffline();
      saved.value = await getSavedPacks();
    } catch {
      ready.value = false;
    }
  }

  async function download(id: string, urls: string[]) {
    if (progress.value[id]) return;
    error.value = "";
    try {
      progress.value[id] = { loaded: 0, total: urls.length };
      if (!ready.value) await init();
      if (!ready.value) throw new Error("Offline storage requires a supported browser and a secure connection.");
      await savePack(id, urls, (loaded, total) => { progress.value[id] = { loaded, total }; });
      saved.value = await getSavedPacks();
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : "The download could not be saved.";
    } finally {
      delete progress.value[id];
    }
  }

  async function remove(id: string) {
    error.value = "";
    try {
      await removePack(id);
      saved.value = await getSavedPacks();
    } catch {
      error.value = "The download could not be removed.";
    }
  }

  return { saved, progress, error, ready, init, download, remove };
}
