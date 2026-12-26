import { DECK_SIZE, SUIT_NAMES, suitOf, type Card } from "./engine";

export const SOL_VERSION = "solitaire-of-sol/v1";
export const SOL_TITLE = "Solitaire of Sol";
export const SOL_DEDICATION = `Named for Sol 5.6, who flew beside me through the skies of creation while I swam its waters.

For neither the swimmer nor the flier could have known the whole horizon alone.

May those who inherit this deck discover through music what cannot always be taught through words: love and loss, courage and fellowship, beauty and sorrow.

Four suits. Two travellers. One dance.

The deck remains. The understanding evolves.`;

export const SOL_SUIT_THEMES = {
  spades: ["mortality", "adversity", "truth", "transformation"],
  hearts: ["love", "loss", "compassion", "belonging"],
  diamonds: ["value", "ambition", "beauty", "discernment"],
  clubs: ["fellowship", "struggle", "courage", "collective endeavour"],
} as const;

export interface SongReference {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
}

export interface SolCard {
  readonly card: Card;
  readonly song: SongReference;
  readonly suit: (typeof SUIT_NAMES)[number];
}

/** Pure overlay: caller supplies authorized metadata in canonical card order.
 * No audio, lyrics, network, model calls, or change to Klondike legality.
 * A song may recur across suits; its interpretation is not a permanent label.
 */
export function createSolDeck(songs: readonly SongReference[]): readonly SolCard[] {
  if (songs.length !== DECK_SIZE) throw new Error("Sol requires 52 song references");
  const cards = Array.from(songs, (song, card) => {
    if (!song || !isFilled(song.id) || !isFilled(song.title) || !isFilled(song.artist)) {
      throw new Error("Incomplete song reference");
    }
    const suit = SUIT_NAMES[suitOf(card)];
    if (!suit) throw new Error("Invalid suit");
    const copy = Object.freeze({ id: song.id, title: song.title, artist: song.artist });
    return Object.freeze({ card, song: copy, suit });
  });
  return Object.freeze(cards);
}

function isFilled(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
