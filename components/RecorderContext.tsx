import { createContext, useContext } from "react";

export const RecorderContext = createContext({
  open: false,
  tunerOpen: false,
  toggleTuner: () => {},
});

export function useRecorder() {
  return useContext(RecorderContext);
}
