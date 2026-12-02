import { isServer } from "solid-js/web";
import { makePersisted } from "@solid-primitives/storage";
import { createContext, createSignal, ParentProps, useContext } from "solid-js";

type ThemeContextType = {
  isDark: () => boolean;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextType>();

export default function ThemeProvider(props: ParentProps) {
  const [isDark, setIsDark] = makePersisted(createSignal(false), {
    name: "dark-mode",
    storage: isServer ? undefined : localStorage,
  });

  const value = {
    isDark,
    toggleTheme: () => setIsDark(!isDark()),
  };

  return (
    <ThemeContext.Provider value={value}>
      <div classList={{ "invert-theme": isDark() }}>{props.children}</div>
    </ThemeContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }

  return context;
};
