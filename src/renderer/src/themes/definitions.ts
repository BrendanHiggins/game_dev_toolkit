import { WorkstationTheme } from './types';

export const FUSION_360_THEME: WorkstationTheme = {
  id: 'cad',
  name: 'Fusion 360 / SolidWorks',
  tagline: 'Parametric Mechanical CAD',
  type: 'cad',
  font: 'Inter',
  desc: 'High-precision engineering workstation with blueprint dimension blue.',
  uiSize: '13px',
  uiRadius: '3px',
  className: 'style-cad',
  colors: {
    bgMain: '#2b2d30',
    bgPanel: '#32353a',
    bgPanelHeader: '#26282b',
    bgInput: '#1e2022',
    accent: '#007acc',
    accentText: '#ffffff',
    border: '#1c1d1f',
    textMain: '#f0f3f6',
    textMuted: '#8b949e',
  },
};

export const UNREAL_ENGINE_THEME: WorkstationTheme = {
  id: 'unreal',
  name: 'Unreal Editor Dark',
  tagline: 'High-End Game Engine Editor',
  type: 'dark',
  font: 'Inter',
  desc: 'Deep slate workspace with sharp contrast and amber/orange highlights.',
  uiSize: '13px',
  uiRadius: '2px',
  className: 'style-unreal',
  colors: {
    bgMain: '#191919',
    bgPanel: '#212121',
    bgPanelHeader: '#141414',
    bgInput: '#111111',
    accent: '#0e70c0',
    accentText: '#ffffff',
    border: '#2c2c2c',
    textMain: '#e2e8f0',
    textMuted: '#94a3b8',
  },
};

export const BLENDER_DARK_THEME: WorkstationTheme = {
  id: 'blender',
  name: 'Blender 4.x Workstation',
  tagline: '3D Content Creation Suite',
  type: 'dark',
  font: 'Inter',
  desc: 'Neutral charcoal workspace with warm accent indicators.',
  uiSize: '13px',
  uiRadius: '4px',
  className: 'style-blender',
  colors: {
    bgMain: '#303030',
    bgPanel: '#3d3d3d',
    bgPanelHeader: '#282828',
    bgInput: '#202020',
    accent: '#e87d0d',
    accentText: '#ffffff',
    border: '#1f1f1f',
    textMain: '#ffffff',
    textMuted: '#a0a0a0',
  },
};

export const WORKSTATION_THEMES: WorkstationTheme[] = [
  FUSION_360_THEME,
  UNREAL_ENGINE_THEME,
  BLENDER_DARK_THEME,
];
