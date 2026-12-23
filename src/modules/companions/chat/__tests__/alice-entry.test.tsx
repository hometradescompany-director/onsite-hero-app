// Regression for onsite-hero-app#26: the chat entry must be on Holons always,
// and a failed message must say what failed.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { TalkToAliceEntry } from "../../components/TalkToAliceEntry";
import { ALICE_PERSONA, ALICE_SLUG, alwaysAvailablePersona } from "../../registry/alice";
import { personaBySlug } from "../../registry/personas";
import { describeChatFailure } from "../failure";

describe("Talk to Alice entry", () => {
  it("renders a labelled button with no registry, maturity or awake-record input", () => {
    const html = renderToStaticMarkup(<TalkToAliceEntry onTalk={() => undefined} />);
    expect(html).toContain('data-testid="talk-to-alice"');
    expect(html).toContain(">Talk to Alice</button>");
    expect(html).not.toContain("disabled");
  });

  it("is mounted on Holons outside every tab", () => {
    const source = readFileSync("src/routes/atlas.holons.tsx", "utf8");
    const entry = source.indexOf("<TalkToAliceEntry");
    expect(entry).toBeGreaterThan(-1);
    // Above the tab switch, so no tab, filter or empty hall can remove it.
    expect(entry).toBeLessThan(source.indexOf('tab === "reconciliation" ?'));
  });

  it("resolves Alice without the awake register or the classical cast", () => {
    expect(personaBySlug[ALICE_SLUG]).toBeUndefined();
    expect(alwaysAvailablePersona("alice")).toBe(ALICE_PERSONA);
    expect(alwaysAvailablePersona("alice-chess")).toBeUndefined();
  });

  it("is wired into the chat endpoint's companion lookup", () => {
    const source = readFileSync("src/routes/api/chat.ts", "utf8");
    expect(source).toContain("personaBySlug[slug] ?? alwaysAvailablePersona(slug)");
  });

  it("states that Alice holds no professional or delegated authority", () => {
    expect(ALICE_PERSONA.systemPrompt).toContain("no professional standing");
    expect(ALICE_PERSONA.systemPrompt).toContain("no delegated authority");
    const html = renderToStaticMarkup(<TalkToAliceEntry onTalk={() => undefined} />);
    expect(html).toContain("no professional or delegated authority");
  });
});

describe("chat failures are named", () => {
  it.each([
    ["Sign in to chat", "sign-in"],
    ["The OpenAI key could not be read from Atlas's secret store.", "provider"],
    ["No chat provider is configured.", "provider"],
    ["Conversation storage is unavailable", "storage"],
    ["Message admission is unavailable", "admission"],
    ["This message was not admitted", "admission"],
  ])("%s -> %s", (raw, kind) => {
    expect(describeChatFailure(raw).kind).toBe(kind);
  });

  it("never invents a cause it was not given", () => {
    expect(describeChatFailure("Failed to fetch").kind).toBe("unknown");
    expect(describeChatFailure(undefined).kind).toBe("unknown");
  });
});
