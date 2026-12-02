import { createContext, useContext, createMemo, createEffect, JSX } from 'solid-js';
import { WorkstationTheme, ThemeContextValue } from './types';
import { UNREAL_ENGINE_THEME, WORKSTATION_THEMES } from './definitions';

const ThemeContext = createContext<ThemeContextValue>();

export function ThemeProvider(props: { children: JSX.Element }) {
  const theme = createMemo<WorkstationTheme>(() => UNREAL_ENGINE_THEME);

  const cssVars = createMemo(() => {
    const current = theme();
    const c = current.colors;
    return {
      '--bg-main': c.bgMain,
      '--bg-panel': c.bgPanel,
      '--bg-panel-header': c.bgPanelHeader,
      '--bg-input': c.bgInput,
      '--accent-color': c.accent,
      '--accent-text': c.accentText,
      '--border-color': c.border,
      '--text-main': c.textMain,
      '--text-muted': c.textMuted,
      '--ui-size': current.uiSize,
      '--ui-radius': current.uiRadius,
    };
  });

  createEffect(() => {
    const vars = cssVars();
    const root = document.documentElement;
    Object.entries(vars).forEach(([key, val]) => {
      root.style.setProperty(key, val);
    });

    const allThemeClasses = WORKSTATION_THEMES.map((t) => t.className).filter(Boolean);
    allThemeClasses.forEach((cls) => document.body.classList.remove(cls));
    const currentCls = theme().className;
    if (currentCls) {
      document.body.classList.add(currentCls);
    }
  });

  const value: ThemeContextValue = {
    theme,
    setThemeId: () => {},
    availableThemes: [UNREAL_ENGINE_THEME],
    cssVars,
  };

  return <ThemeContext.Provider value={value}>{props.children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
