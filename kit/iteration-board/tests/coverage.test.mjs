import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { BLOCK_TYPES } from "../src/blocks/registry.mjs";
import { checkCoverage } from "../../../tools/integrations/coverage/check.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const html = readFileSync(
  join(root, "kit", "iteration-board", "examples", "catalog", "index.html"),
  "utf8",
);
const page = JSON.parse(
  readFileSync(
    join(root, "kit", "iteration-board", "examples", "kitchen-sink", "page.json"),
    "utf8",
  ),
);

test("coverage: все блоки есть в каталоге и витрине", () => {
  const { types, failures } = checkCoverage(html, page);
  assert.equal(types, BLOCK_TYPES.length);
  assert.deepEqual(failures, []);
});

test("coverage: пропавший блок ловится", () => {
  const broken = html.replace('id="block-table"', 'id="block-table-missing"');
  const { failures } = checkCoverage(broken, page);
  assert.ok(failures.some((failure) => failure.includes("каталог: нет блока table")));
});

test("coverage: пропавший блок витрины ловится", () => {
  const brokenPage = { blocks: page.blocks.filter((block) => block.type !== "graph") };
  const { failures } = checkCoverage(html, brokenPage);
  assert.ok(failures.some((failure) => failure.includes("kitchen-sink: нет блока graph")));
});
