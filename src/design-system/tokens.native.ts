export const tokens = {
  "version": "2.0.0",
  "project": "3DAltoque",
  "date": "2026-12-29",
  "fonts": {
    "display": "Inter",
    "body": "Inter",
    "mono": "ui-monospace"
  },
  "colors": {
    "primitive": {
      "obsidian950": "#111111",
      "obsidian900": "#1A1A1A",
      "obsidian850": "#202020",
      "obsidian800": "#272727",
      "stone50": "#F5F5F4",
      "stone400": "#9F9F9C",
      "amber300": "#E8BA8A",
      "sage300": "#8FBF9F",
      "sky300": "#9CC3F0",
      "coral400": "#F0715A"
    },
    "light": {
      "canvas": "#ECECE9",
      "surface": "#FAFAF8",
      "surfaceRaised": "#FFFFFF",
      "surfaceMuted": "#F3F3F0",
      "text": "#1D1D1C",
      "textMuted": "#666661",
      "border": "rgba(0,0,0,0.12)",
      "primary": "#1D1D1C",
      "primaryHover": "#000000",
      "onPrimary": "#FAFAF8",
      "secondary": "rgba(0,0,0,0.06)",
      "onSecondary": "#1D1D1C",
      "focus": "#1D1D1C",
      "neon": "#8A4B00",
      "danger": "#A61B32",
      "onDanger": "#FFFFFF",
      "dangerBg": "#FDEDF1",
      "success": "#116744",
      "successBg": "#E6F5ED",
      "warning": "#8A4B00",
      "warningBg": "#FFF1D6",
      "info": "#0E4B68",
      "infoBg": "#DFF5FA",
      "overlay": "rgba(0,0,0,0.55)",
      "brandCyan": "#1D1D1C",
      "brandMagenta": "#8A4B00",
      "brandInk": "#1D1D1C",
      "brandSteel": "#666661",
      "accentText": "#8A4B00",
      "accentBg": "#FFF1D6"
    },
    "dark": {
      "canvas": "#111111",
      "surface": "#1A1A1A",
      "surfaceRaised": "#202020",
      "surfaceMuted": "#151515",
      "text": "#F5F5F4",
      "textMuted": "#9F9F9C",
      "border": "rgba(255,255,255,0.11)",
      "primary": "#F5F5F4",
      "primaryHover": "#FFFFFF",
      "onPrimary": "#121212",
      "secondary": "#272727",
      "onSecondary": "#F5F5F4",
      "focus": "#F5F5F4",
      "neon": "#E8BA8A",
      "danger": "#F0715A",
      "onDanger": "#1A0E0B",
      "dangerBg": "rgba(240,113,90,0.12)",
      "success": "#8FBF9F",
      "successBg": "rgba(143,191,159,0.12)",
      "warning": "#E8BA8A",
      "warningBg": "rgba(232,186,138,0.12)",
      "info": "#9CC3F0",
      "infoBg": "rgba(156,195,240,0.12)",
      "overlay": "rgba(0,0,0,0.68)",
      "brandCyan": "#F5F5F4",
      "brandMagenta": "#E8BA8A",
      "brandInk": "#111111",
      "brandSteel": "#9F9F9C",
      "accentText": "#E8BA8A",
      "accentBg": "rgba(232,186,138,0.12)"
    }
  },
  "spacing": {
    "0": 0,
    "1": 4,
    "2": 8,
    "3": 12,
    "4": 16,
    "5": 20,
    "6": 24,
    "8": 32,
    "10": 40,
    "12": 48,
    "16": 64,
    "20": 80,
    "24": 96
  },
  "radius": {
    "sm": 6,
    "md": 10,
    "lg": 14,
    "xl": 20,
    "pill": 999
  },
  "fontSize": {
    "caption": 12,
    "label": 14,
    "body": 16,
    "lead": 20,
    "title": 24,
    "section": 32,
    "display": 40
  },
  "lineHeight": {
    "tight": 1.18,
    "heading": 1.25,
    "body": 1.58
  },
  "fontWeight": {
    "regular": 400,
    "medium": 500,
    "semibold": 600,
    "bold": 700
  },
  "size": {
    "controlSm": 44,
    "control": 44,
    "controlLg": 52,
    "touchTarget": 44,
    "icon": 20,
    "sidebar": 248,
    "contentMax": 1220
  },
  "breakpoint": {
    "sm": 640,
    "md": 900,
    "lg": 1200
  },
  "motion": {
    "quick": 140,
    "base": 200,
    "slow": 280
  },
  "layer": {
    "base": 0,
    "sticky": 20,
    "overlay": 50,
    "toast": 70
  }
} as const;
