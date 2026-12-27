import { apiState } from "@/services/state";
import { proxy, ref } from "valtio";
import {
  audioResourceManager,
  AudioResourceManager,
} from "@/utils/AudioResourceManager";
import { db } from "@/utils/indexedDB";
import { soundPresets } from "@/utils/soundPresets";
import { subscribeKey } from "valtio/utils";

export interface AppState {
  user: {
    id: string;
    name: string;
    token?: string;
  };
  isInit: boolean;
  isPresetInit: boolean;
  syncing: boolean;
  resourceManager: AudioResourceManager;
  audioPreset: {
    guitar: keyof typeof soundPresets;
    piano: keyof typeof soundPresets;
  };
  practiceSkin: "default" | "roshengy";
}

export const DEFAULT_AUDIO_PRESET: AppState["audioPreset"] = {
  guitar: "guitar",
  piano: "piano",
};

apiState.authToken = "";

export const appStore = proxy<AppState>({
  user: {
    id: "",
    name: "",
    token: "",
  },
  isInit: false,
  isPresetInit: false,
  syncing: false,
  resourceManager: ref(
    typeof window !== "undefined"
      ? audioResourceManager
      : new AudioResourceManager()
  ),
  audioPreset: {
    guitar: "guitar",
    piano: "piano",
  },
  practiceSkin:
    typeof window !== "undefined"
      ? (localStorage.getItem("practiceSkin") as any) || "default"
      : "default",
});

if (typeof window !== "undefined") {
  (window as any).globalState = appStore;
}

if (typeof window !== "undefined") {
  subscribeKey(
    appStore,
    "audioPreset",
    () => {
      if (!appStore.isPresetInit) return;
      db.setItem("audioPreset", JSON.stringify(appStore.audioPreset)).catch(
        (error) => {
          console.error("Failed to save audioPreset to IndexedDB:", error);
        }
      );
    },
    true
  );
}

if (typeof window !== "undefined") {
  subscribeKey(
    appStore,
    "isInit",
    async () => {
      if (!appStore.isInit) return;
      let shouldPersistDefault = false;

      try {
        appStore.isPresetInit = false;
        const savedPreset = await db.getItem("audioPreset");
        if (savedPreset) {
          const parsed = JSON.parse(savedPreset);
          appStore.audioPreset = {
            guitar: parsed?.guitar || DEFAULT_AUDIO_PRESET.guitar,
            piano: parsed?.piano || DEFAULT_AUDIO_PRESET.piano,
          };
        } else {
          appStore.audioPreset = { ...DEFAULT_AUDIO_PRESET };
          shouldPersistDefault = true;
        }
      } catch (error) {
        console.error("Failed to load audioPreset from IndexedDB:", error);
      } finally {
        appStore.isPresetInit = true;
      }

      if (shouldPersistDefault) {
        db.setItem("audioPreset", JSON.stringify(DEFAULT_AUDIO_PRESET)).catch(
          (error) => {
            console.error(
              "Failed to initialize default audioPreset in IndexedDB:",
              error
            );
          }
        );
      }
    },
    true
  );
}

if (typeof window !== "undefined") {
  subscribeKey(
    appStore,
    "practiceSkin",
    () => {
      try {
        localStorage.setItem("practiceSkin", appStore.practiceSkin);
      } catch {}
    },
    true
  );
}
