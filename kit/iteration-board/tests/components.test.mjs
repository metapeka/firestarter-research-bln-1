import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { BLOCKS, renderBlock } from "../src/blocks/registry.mjs";
import { FLOW_STEPS, renderFlow } from "../src/components.mjs";
import { readTheme } from "../src/shell.mjs";

/**
 * Компонентные снапшоты (фаза 6).
 *
 * Эталон — HTML одного компонента на фикстуре, не вся страница.
 * Обновление только осознанно:
 *   UPDATE_SNAPSHOTS=1 node --test kit/iteration-board/tests/components.test.mjs
 */

const here = dirname(fileURLToPath(import.meta.url));
const fixtures = join(here, "fixtures", "components");
const update = process.env.UPDATE_SNAPSHOTS === "1";

const COMPONENTS = {
  stats: () => renderBlock(BLOCKS.stats.example),
  cards: () => renderBlock(BLOCKS.cards.example),
  table: () => renderBlock(BLOCKS.table.example),
  flow: () => renderFlow(FLOW_STEPS),
};

for (const [name, render] of Object.entries(COMPONENTS)) {
  test(`component snapshot: ${name}`, () => {
    const html = `${render()}\n`;
    const path = join(fixtures, `${name}.html`);
    if (update) {
      mkdirSync(fixtures, { recursive: true });
      writeFileSync(path, html);
      return;
    }
    assert.ok(
      existsSync(path),
      `нет эталона ${name}.html; запусти UPDATE_SNAPSHOTS=1 node --test kit/iteration-board/tests/components.test.mjs`,
    );
    assert.equal(
      html,
      readFileSync(path, "utf8"),
      `эталон ${name}.html устарел; обнови его осознанно`,
    );
  });
}

test("layout CSS: шапка detail вне сетки, dashboard в одну колонку", () => {
  const theme = readTheme();
  assert.match(theme, /\.layout--detail\s*\{\s*display:\s*block;/);
  assert.match(theme, /\.layout--detail \.layout__body\s*\{[^}]*display:\s*grid;/);
  assert.match(
    theme,
    /\.layout--dashboard \.layout__grid\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);/,
  );
  assert.match(
    theme,
    /\.stats\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(150px,\s*1fr\)\);/,
  );
});

test("component snapshot: тема содержит CSS компонентов", () => {
  const theme = readTheme();
  for (const selector of [".stats", ".stat", ".cards", ".card", ".flow", ".table"]) {
    assert.match(theme, new RegExp(`${selector.replace(".", "\\.")}(?![\\w-])`), `в theme.css нет ${selector}`);
  }
});
