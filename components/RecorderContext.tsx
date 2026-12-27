import { createContext, useContext } from "react";

export const RecorderContext = createContext({ open: false });

export function useRecorder() {
  return useContext(RecorderContext);
}
