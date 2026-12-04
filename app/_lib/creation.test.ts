import { describe, it, expect } from "vitest";
import {
  validateBio,
  validateDescription,
  validateDisplayName,
  validateTags,
  validateTitle,
  validateVisibility,
} from "./creation";
import { AVAILABLE_TAGS } from "./tags";

describe("validateTitle", () => {
  it("returns the trimmed title", () => {
    expect(validateTitle("  Creeper face  ")).toBe("Creeper face");
  });

  it.each([undefined, null, 42, "", "   "])("rejects %j as missing", (v) => {
    expect(() => validateTitle(v)).toThrow("Title is required.");
  });

  it("measures the 80-character limit after trimming", () => {
    const max = "a".repeat(80);
    expect(validateTitle(max)).toBe(max);
    expect(validateTitle(`  ${max}  `)).toBe(max);
    expect(() => validateTitle("a".repeat(81))).toThrow(
      "Title must be 80 characters or fewer.",
    );
  });
});

describe("validateDescription", () => {
  it.each([undefined, null, ""])("treats %j as an empty description", (v) => {
    expect(validateDescription(v)).toBe("");
  });

  it("returns the trimmed description", () => {
    expect(validateDescription("  A pixel sunset.\n")).toBe("A pixel sunset.");
  });

  it("rejects a non-string", () => {
    expect(() => validateDescription(123)).toThrow("Description must be a string.");
  });

  it("accepts 500 characters and rejects 501", () => {
    const max = "a".repeat(500);
    expect(validateDescription(max)).toBe(max);
    expect(() => validateDescription("a".repeat(501))).toThrow(
      "Description must be 500 characters or fewer.",
    );
  });
});

describe("validateTags", () => {
  it("accepts an empty array", () => {
    expect(validateTags([])).toEqual([]);
  });

  it("accepts every slug in AVAILABLE_TAGS", () => {
    for (const { slug } of AVAILABLE_TAGS) {
      expect(validateTags([slug])).toEqual([slug]);
    }
  });

  it("accepts up to three tags and rejects a fourth", () => {
    const four = AVAILABLE_TAGS.slice(0, 4).map((t) => t.slug);
    expect(validateTags(four.slice(0, 3))).toEqual(four.slice(0, 3));
    expect(() => validateTags(four)).toThrow("Maximum 3 tags allowed.");
  });

  it.each([undefined, null, "animals", { 0: "animals" }])("rejects %j as not an array", (v) => {
    expect(() => validateTags(v)).toThrow("Tags must be an array.");
  });

  it("names every unknown tag in the error", () => {
    expect(() => validateTags(["animals", "dragons", "castles"])).toThrow(
      "Unknown tag(s): dragons, castles",
    );
  });

  it("matches slugs, not display labels", () => {
    // The gallery filters Firestore by slug, so a label sneaking through would
    // store a tag that no `?tag=` query can ever match.
    expect(() => validateTags(["Animals"])).toThrow("Unknown tag(s): Animals");
  });
});

describe("validateVisibility", () => {
  it.each(["public", "private"] as const)("accepts %s", (v) => {
    expect(validateVisibility(v)).toBe(v);
  });

  it.each([undefined, null, "", "Public", "unlisted", true])("rejects %j", (v) => {
    expect(() => validateVisibility(v)).toThrow(
      "Visibility must be 'public' or 'private'.",
    );
  });
});

describe("validateBio", () => {
  it.each([undefined, null, ""])("treats %j as an empty bio", (v) => {
    expect(validateBio(v)).toBe("");
  });

  it("returns the trimmed bio", () => {
    expect(validateBio("  Builder since beta 1.7  ")).toBe("Builder since beta 1.7");
  });

  it("rejects a non-string", () => {
    expect(() => validateBio(["bio"])).toThrow("Bio must be a string.");
  });

  it("accepts 300 characters and rejects 301", () => {
    const max = "a".repeat(300);
    expect(validateBio(max)).toBe(max);
    expect(() => validateBio("a".repeat(301))).toThrow("Bio must be 300 characters or fewer.");
  });
});

describe("validateDisplayName", () => {
  it("returns the trimmed name", () => {
    expect(validateDisplayName("  Steve  ")).toBe("Steve");
  });

  it.each([undefined, null, 7, "", "  "])("rejects %j as missing", (v) => {
    expect(() => validateDisplayName(v)).toThrow("Display name is required.");
  });

  it("measures the 60-character limit after trimming", () => {
    const max = "a".repeat(60);
    expect(validateDisplayName(` ${max} `)).toBe(max);
    expect(() => validateDisplayName("a".repeat(61))).toThrow(
      "Display name must be 60 characters or fewer.",
    );
  });
});
