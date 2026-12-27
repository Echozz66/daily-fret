import { createContext, useContext } from "react";
import { useMetronome } from "@/hooks/useMetronome";

export type MetronomeController = ReturnType<typeof useMetronome>;

export const MetronomeContext = createContext<MetronomeController | null>(null);

export function useGlobalMetronome() {
  const value = useContext(MetronomeContext);
  if (!value) throw new Error("MetronomeContext is not provided");
  return value;
}
