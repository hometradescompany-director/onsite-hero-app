import type { AndroidSymbol, SFSymbol } from "expo-symbols";

import { palette } from "./theme";

export interface AppTab {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
}

export const accent = palette.dark.primary;
// Android's selected-tab pill: the accent mixed into the card colour.
export const accentTint = palette.dark.secondary;

// Yin (the node) and Yang (the game) are the app's two halves; both layouts map over this list.
export const tabs: AppTab[] = [
  {
    name: "index",
    title: "Node",
    sf: { default: "dot.radiowaves.left.and.right", selected: "dot.radiowaves.left.and.right" },
    md: "sensors",
    web: "sensors",
  },
  {
    name: "game",
    title: "Game",
    sf: { default: "book", selected: "book.fill" },
    md: "menu_book",
    web: "menu_book",
  },
];
