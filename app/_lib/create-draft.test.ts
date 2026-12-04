import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import {
  clearCreateDraft,
  decodeCreateDraftGrid,
  loadCreateDraft,
  saveCreateDraft,
  type CreateDraftInput,
} from "./create-draft";
import { encodeGrid } from "./creation-grid";
import { GENERATION_BLOCKS, type MinecraftBlock } from "./blocks";

// The draft lives in sessionStorage, with IndexedDB as the fallback when the
// payload does not fit. The node environment has neither, so sessionStorage is
// an in-memory stub and IndexedDB is explicitly absent: the IndexedDB path is
// browser territory (the guest-draft E2E in #35), and these tests cover only the
// encode/decode contract and the sessionStorage round-trip.
const SESSION_KEY = "mpag-create-draft";

class MemoryStorage {
  private items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, String(value));
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
}

let storage: MemoryStorage;

beforeEach(() => {
  storage = new MemoryStorage();
  vi.stubGlobal("sessionStorage", storage);
  vi.stubGlobal("indexedDB", undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const byId = (id: string): MinecraftBlock => {
  const block = GENERATION_BLOCKS.find((b) => b.id === id);
  if (!block) throw new Error(`fixture block missing: ${id}`);
  return block;
};

const BLACK_WOOL = byId("minecraft:black_wool");
const BLUE_WOOL = byId("minecraft:blue_wool");
const BROWN_WOOL = byId("minecraft:brown_wool");

function draftInput(blockGrid: MinecraftBlock[][]): CreateDraftInput {
  return {
    blockGrid,
    width: blockGrid[0]?.length ?? 0,
    height: blockGrid.length,
    orientation: "vertical",
    schematicName: "sunset",
    fillBlockId: "minecraft:white_wool",
    foundationEnabled: true,
    foundationBlockId: "minecraft:stone",
    selectedCategories: ["Wool", "Concrete"],
  };
}

/**
 * A grid whose gzipped encoding is larger than the 0x8000-byte chunk
 * `uint8ToB64` feeds to `String.fromCharCode`. Blocks are drawn from a seeded
 * LCG so the indices do not compress away and the size is stable across runs.
 */
function noisyGrid(size: number): MinecraftBlock[][] {
  let seed = 0x2545f491;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed;
  };
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => GENERATION_BLOCKS[next() % GENERATION_BLOCKS.length]),
  );
}

describe("saveCreateDraft encoding", () => {
  it("stores the grid as standard base64 of the encodeGrid bytes", async () => {
    const grid = [
      [BLACK_WOOL, BLUE_WOOL, BROWN_WOOL],
      [BROWN_WOOL, BLACK_WOOL, BLUE_WOOL],
    ];

    await saveCreateDraft(draftInput(grid));

    // Decode with Buffer rather than with create-draft's own b64ToUint8, so a
    // bug shared by the hand-rolled encoder and decoder cannot pass unnoticed.
    const stored = JSON.parse(storage.getItem(SESSION_KEY)!);
    expect(new Uint8Array(Buffer.from(stored.gridB64, "base64"))).toEqual(encodeGrid(grid));
  });

  it("encodes a grid larger than one String.fromCharCode chunk", async () => {
    const grid = noisyGrid(200);
    const bytes = encodeGrid(grid);
    expect(bytes.length).toBeGreaterThan(0x8000);

    await saveCreateDraft(draftInput(grid));

    const stored = JSON.parse(storage.getItem(SESSION_KEY)!);
    expect(stored.gridB64).toBe(Buffer.from(bytes).toString("base64"));
  });

  it("writes nothing for an empty grid", async () => {
    await saveCreateDraft(draftInput([]));
    expect(storage.getItem(SESSION_KEY)).toBeNull();
  });
});

describe("saveCreateDraft / loadCreateDraft round-trip", () => {
  it("restores the settings and a non-square grid without transposing it", async () => {
    const grid = [
      [BLACK_WOOL, BLUE_WOOL, BROWN_WOOL],
      [BROWN_WOOL, BLACK_WOOL, BLUE_WOOL],
    ];
    const input = draftInput(grid);

    await saveCreateDraft(input);
    const payload = await loadCreateDraft();

    expect(payload).toMatchObject({
      v: 1,
      width: 3,
      height: 2,
      orientation: "vertical",
      schematicName: "sunset",
      fillBlockId: "minecraft:white_wool",
      foundationEnabled: true,
      foundationBlockId: "minecraft:stone",
      selectedCategories: ["Wool", "Concrete"],
    });
    expect(decodeCreateDraftGrid(payload!)).toEqual(grid);
  });

  it("restores a grid larger than one String.fromCharCode chunk", async () => {
    const grid = noisyGrid(200);

    await saveCreateDraft(draftInput(grid));
    const payload = await loadCreateDraft();

    expect(decodeCreateDraftGrid(payload!)).toEqual(grid);
  });

  it("reopens the save modal by default", async () => {
    await saveCreateDraft(draftInput([[BLACK_WOOL]]));
    expect((await loadCreateDraft())?.openSaveModal).toBe(true);
  });

  it("keeps openSaveModal false for a parked draft", async () => {
    await saveCreateDraft({ ...draftInput([[BLACK_WOOL]]), openSaveModal: false });
    expect((await loadCreateDraft())?.openSaveModal).toBe(false);
  });
});

describe("loadCreateDraft", () => {
  it("returns null when there is no draft", async () => {
    expect(await loadCreateDraft()).toBeNull();
  });

  it.each([
    ["malformed JSON", "{not json"],
    ["an unknown version", JSON.stringify({ v: 2, gridB64: "AAAA" })],
    ["a missing grid", JSON.stringify({ v: 1, gridB64: "" })],
  ])("ignores %s in sessionStorage", async (_label, raw) => {
    storage.setItem(SESSION_KEY, raw);
    expect(await loadCreateDraft()).toBeNull();
  });
});

describe("clearCreateDraft", () => {
  it("removes the stored draft", async () => {
    await saveCreateDraft(draftInput([[BLACK_WOOL]]));

    await clearCreateDraft();

    expect(storage.getItem(SESSION_KEY)).toBeNull();
    expect(await loadCreateDraft()).toBeNull();
  });
});
