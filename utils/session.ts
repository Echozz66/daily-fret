import { apiState } from "@/services/state";
import { appStore } from "@/stores/store";
import { chordActions } from "@/stores/chordStore";
import { planActions } from "@/stores/planStore";
import { dbManager } from "@/utils/indexedDB";
import { clearRecordingStreamCache } from "@/utils/practiceApi";

export type AuthSession = {
  id: string | number;
  name: string;
  token: string;
};

let sessionQueue: Promise<void> = Promise.resolve();

function enqueueSessionOp(op: () => Promise<void>): Promise<void> {
  const next = sessionQueue.then(op, op);
  sessionQueue = next.catch(() => undefined);
  return next;
}

async function clearUserDataAndStores(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem("auth");
  } catch {
    // ignore storage errors
  }
  clearRecordingStreamCache();
  dbManager.cancelPendingSync();
  planActions.reset();
  chordActions.reset();
  appStore.syncing = false;
  await dbManager.clear().catch(() => undefined);
}

export function resetClientSession(): Promise<void> {
  return enqueueSessionOp(async () => {
    apiState.authToken = "";
    await clearUserDataAndStores();
    appStore.user = { id: "", name: "", token: "" };
  });
}

export function applyAuthSession(session: AuthSession): Promise<void> {
  return enqueueSessionOp(async () => {
    const normalized = {
      id: String(session.id),
      name: session.name,
      token: session.token,
    };
    apiState.authToken = "";
    await clearUserDataAndStores();
    apiState.authToken = normalized.token;
    try {
      localStorage.setItem("auth", JSON.stringify(normalized));
    } catch {
      // ignore storage errors
    }
    appStore.user = normalized;
  });
}
