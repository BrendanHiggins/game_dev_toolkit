import { Accessor } from 'solid-js';

export interface WorkstationThemeColors {
  bgMain: string;
  bgPanel: string;
  bgPanelHeader: string;
  bgInput: string;
  accent: string;
  accentText: string;
  border: string;
  textMain: string;
  textMuted: string;
}

export type WorkstationCategory = 'cad' | 'dark' | 'synthwave';

export interface WorkstationTheme {
  id: string;
  name: string;
  tagline: string;
  type: WorkstationCategory;
  font: string;
  desc: string;
  uiSize: string;
  uiRadius: string;
  className: string;
  colors: WorkstationThemeColors;
}

export interface ThemeContextValue {
  theme: Accessor<WorkstationTheme>;
  setThemeId: (id: string) => void;
  availableThemes: WorkstationTheme[];
  cssVars: Accessor<Record<string, string>>;
}
