import { describe, it, expect } from "vitest";
import { AVAILABLE_TAGS } from "./tags";

describe("AVAILABLE_TAGS", () => {
  it("has unique slugs", () => {
    const slugs = AVAILABLE_TAGS.map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("has unique labels", () => {
    // CreationMetaPanel maps a label back to its slug with
    // `AVAILABLE_TAGS.find((t) => t.label === label)` and uses the label as the
    // React key, so two tags sharing a label would link to the wrong gallery.
    const labels = AVAILABLE_TAGS.map((t) => t.label);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("uses lowercase, URL-safe slugs", () => {
    // Slugs are interpolated unescaped into `/gallery?tag=…` and stored as-is in
    // Firestore's `tags` array, which `?tag=` filters with array-contains.
    for (const { slug } of AVAILABLE_TAGS) {
      expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
  });

  it("gives every tag a non-empty label", () => {
    for (const { label } of AVAILABLE_TAGS) {
      expect(label.trim()).not.toBe("");
    }
  });
});
