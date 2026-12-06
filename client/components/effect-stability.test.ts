import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const projectSrc = readFileSync(resolve(__dirname, "project.tsx"), "utf8");
const mediaSrc = readFileSync(resolve(__dirname, "media.tsx"), "utf8");

function effectDepsAfter(source: string, anchor: string): string {
  const start = source.indexOf(anchor);
  expect(start).toBeGreaterThan(-1);
  const effectStart = source.indexOf("useEffect(", start);
  expect(effectStart).toBeGreaterThan(-1);
  let depth = 0;
  let end = effectStart + "useEffect(".length - 1;
  for (; end < source.length; end++) {
    if (source[end] === "(") depth++;
    else if (source[end] === ")") {
      depth--;
      if (depth === 0) break;
    }
  }
  const block = source.slice(effectStart, end + 1);
  const match = block.match(/,\s*(\[[^\]]*\])\s*\)$/);
  expect(match).not.toBeNull();
  return match![1]!;
}

describe("client component effect stability", () => {
  it("Changes() does not put fresh parsedPaths object in useEffect deps", () => {
    const deps = effectDepsAfter(projectSrc, "export function Changes(");
    expect(deps).not.toContain("parsedPaths");
    expect(deps).toContain("pathsKey");
    expect(deps).toContain("pathsOk");
  });

  it("Threads() does not put fresh parsedIds object in useEffect deps", () => {
    const deps = effectDepsAfter(projectSrc, "export function Threads(");
    expect(deps).not.toContain("parsedIds");
    expect(deps).toContain("idsKey");
    expect(deps).toContain("idsOk");
  });

  it("Transcript() calls useMemo unconditionally before early return", () => {
    const fnStart = projectSrc.indexOf("export function Transcript(");
    const fnEnd = projectSrc.indexOf("export function Provenance(", fnStart);
    const body = projectSrc.slice(fnStart, fnEnd);
    const earlyReturn = body.indexOf("if (!parsed.ok) return");
    const lastUseMemo = body.lastIndexOf("useMemo(");
    expect(earlyReturn).toBeGreaterThan(-1);
    expect(lastUseMemo).toBeGreaterThan(-1);
    expect(lastUseMemo).toBeLessThan(earlyReturn);
  });

  it("MapView() stabilizes geocode deps and excludes tileData from tile loader effect", () => {
    const geocodeDeps = effectDepsAfter(mediaSrc, "export function MapView(");
    expect(geocodeDeps).not.toMatch(/\bplaces\b/);
    expect(geocodeDeps).toContain("placesKey");

    const tileDeps = effectDepsAfter(mediaSrc, "mountedRef.current = false;");
    expect(tileDeps).not.toContain("tileData");
    expect(tileDeps).toContain("tilesKey");
  });
});
