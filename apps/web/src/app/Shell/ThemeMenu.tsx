import { Check, ChevronsUpDown, Monitor, Moon, Sun } from 'lucide-react';
import type { ReactNode } from 'react';

import {
  MenuItem,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from '#shared/ui/Popover/index.ts';

import { type ThemeChoice, useTheme } from '../theme.ts';
import { navItem } from './nav-item.ts';

const themes: { choice: ThemeChoice; label: string; icon: ReactNode }[] = [
  { choice: 'system', label: 'System', icon: <Monitor /> },
  { choice: 'light', label: 'Light', icon: <Sun /> },
  { choice: 'dark', label: 'Dark', icon: <Moon /> },
];

/** The theme, as the system has it, light or dark, chosen in a small menu. */
export function ThemeMenu() {
  const [choice, choose] = useTheme();
  const current = themes.find((theme) => theme.choice === choice) ?? themes[0];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className={navItem({ isActive: false })}>
          {current?.icon}
          <span className="flex-1 text-left">Theme</span>
          <span className="text-caption text-muted">{current?.label}</span>
          <ChevronsUpDown className="text-muted" />
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="start">
        {themes.map((theme) => (
          <PopoverClose asChild key={theme.choice}>
            <MenuItem onClick={() => choose(theme.choice)}>
              {theme.icon}
              <span className="flex-1">{theme.label}</span>
              {theme.choice === choice && <Check />}
            </MenuItem>
          </PopoverClose>
        ))}
      </PopoverContent>
    </Popover>
  );
}
