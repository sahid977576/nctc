import { createContext, useContext } from "react";

interface LayoutOverrideContextType {
  isOverridden: boolean;
}

export const LayoutOverrideContext = createContext<LayoutOverrideContextType>({ isOverridden: false });

export const useLayoutOverride = () => useContext(LayoutOverrideContext);
