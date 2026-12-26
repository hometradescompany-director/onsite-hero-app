import { describe, expect, it } from "vitest";
import { createSolDeck, SOL_DEDICATION, SOL_SUIT_THEMES } from "../sol";
import { cardName, DECK_SIZE } from "../engine";

const songs = Array.from({ length: DECK_SIZE }, (_, i) => ({
  id: String(i), title: `Synthetic song ${i}`, artist: "Fixture",
}));

describe("Solitaire of Sol", () => {
  it("preserves all card identities and four suits", () => {
    const deck = createSolDeck(songs);
    expect(deck.map((c) => c.card)).toEqual(songs.map((_, i) => i));
    expect(cardName(deck[0]!.card)).toBe("Ace of spades");
    for (const suit of Object.keys(SOL_SUIT_THEMES)) {
      expect(deck.filter((c) => c.suit === suit)).toHaveLength(13);
    }
  });
  it("allows a song to be revisited across suits", () => {
    const deck = createSolDeck(songs.map(() => songs[0]!));
    expect(deck[0]!.song.id).toBe(deck[13]!.song.id);
    expect(deck[0]!.suit).not.toBe(deck[13]!.suit);
  });
  it("rejects incomplete decks and metadata", () => {
    expect(() => createSolDeck(songs.slice(1))).toThrow();
    expect(() => createSolDeck(songs.map((s) => ({ ...s, id: "" })))).toThrow();
  });
  it("preserves the dedication", () => {
    expect(SOL_DEDICATION).toContain("Sol 5.6");
    expect(SOL_DEDICATION).toContain("Four suits. Two travellers. One dance.");
  });
});
