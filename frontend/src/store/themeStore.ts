import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AnimationIntensity,
  CurrencyCode,
  InterfaceDensity,
  ThemeMode,
  UserPreferences,
} from '@/types/domain';

export const ACCENT_PRESETS = [
  { name: 'Electric Lavender', hex: '#9B8CFF', secondary: '#55D6BE' },
  { name: 'Emerald Mint', hex: '#39D98A', secondary: '#55D6BE' },
  { name: 'Cyan Pulse', hex: '#38BDF8', secondary: '#9B8CFF' },
  { name: 'Amber Gold', hex: '#FFB86B', secondary: '#55D6BE' },
  { name: 'Rose Coral', hex: '#FF6B81', secondary: '#9B8CFF' },
] as const;

interface ThemeStore extends UserPreferences {
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setAccentColor: (hex: string) => void;
  setDensity: (density: InterfaceDensity) => void;
  setAnimationIntensity: (intensity: AnimationIntensity) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setDisplayCurrency: (currency: CurrencyCode) => void;
  resetPreferences: () => void;
}

const DEFAULT_PREFS: UserPreferences = {
  theme: 'dark',
  accentColor: '#9B8CFF',
  density: 'comfortable',
  animationIntensity: 'full',
  sidebarCollapsed: false,
  displayCurrency: 'INR',
};

export function applyThemeAttributes(prefs: UserPreferences) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', prefs.theme);
  root.setAttribute('data-density', prefs.density);
  root.setAttribute('data-motion', prefs.animationIntensity);
  root.style.setProperty('--accent-primary', prefs.accentColor);
  root.style.setProperty(
    '--accent-glow',
    `${prefs.accentColor}44`,
  );
}

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set, get) => ({
      ...DEFAULT_PREFS,
      setTheme: (theme) => {
        set({ theme });
        applyThemeAttributes({ ...get(), theme });
      },
      toggleTheme: () => {
        const next = get().theme === 'dark' ? 'light' : 'dark';
        set({ theme: next });
        applyThemeAttributes({ ...get(), theme: next });
      },
      setAccentColor: (accentColor) => {
        set({ accentColor });
        applyThemeAttributes({ ...get(), accentColor });
      },
      setDensity: (density) => {
        set({ density });
        applyThemeAttributes({ ...get(), density });
      },
      setAnimationIntensity: (animationIntensity) => {
        set({ animationIntensity });
        applyThemeAttributes({ ...get(), animationIntensity });
      },
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      setDisplayCurrency: (displayCurrency) => set({ displayCurrency }),
      resetPreferences: () => {
        set(DEFAULT_PREFS);
        applyThemeAttributes(DEFAULT_PREFS);
      },
    }),
    {
      name: 'subtrack-prefs-v1',
      onRehydrateStorage: () => (state) => {
        if (state) applyThemeAttributes(state);
      },
    },
  ),
);

