import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import {
  checkPairs,
  contrastRatio,
  loadThemes,
  parseColor,
} from "../../../tools/integrations/contrast/check.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const tokens = readFileSync(join(here, "..", "src", "tokens.css"), "utf8");
const pairs = JSON.parse(
  readFileSync(join(here, "..", "..", "..", "tools", "integrations", "contrast", "pairs.json"), "utf8"),
);

test("contrast: чёрный на белом — 21", () => {
  const black = parseColor("#000");
  const white = parseColor("#ffffff");
  assert.ok(black && white);
  assert.equal(Math.round(contrastRatio(black, white)), 21);
});

test("contrast: все пары тем проходят WCAG AA", () => {
  const { rows, failures } = checkPairs(loadThemes(tokens), pairs);
  assert.equal(rows.length, pairs.length * 3);
  assert.deepEqual(failures, []);
});

test("contrast: альфа-цвет композитится на фон", () => {
  const fg = parseColor("rgba(0, 0, 0, .5)");
  const bg = parseColor("#ffffff");
  assert.ok(fg && bg);
  const ratio = contrastRatio(
    { ...fg, r: fg.r, g: fg.g, b: fg.b, a: 0.5 },
    bg,
  );
  assert.ok(ratio > 1);
});
