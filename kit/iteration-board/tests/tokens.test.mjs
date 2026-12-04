import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { readTheme } from "../src/shell.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const tokens = readFileSync(join(here, "..", "src", "tokens.css"), "utf8");
const theme = readFileSync(join(here, "..", "src", "theme.css"), "utf8");

test("tokens: три уровня и темы", () => {
  assert.match(tokens, /--color-paper-50:/);
  assert.match(tokens, /--surface:/);
  assert.match(tokens, /--card-bg:/);
  assert.match(tokens, /\[data-theme="dark"\]/);
  assert.match(tokens, /\[data-theme="high-contrast"\]/);
  assert.match(tokens, /prefers-reduced-motion/);
});

test("tokens: компоненты не содержат сырых цветов", () => {
  assert.doesNotMatch(theme, /#[0-9a-fA-F]{3,8}\b/);
  assert.doesNotMatch(theme, /\brgba?\(/);
  assert.doesNotMatch(theme, /\bhsla?\(/);
});

test("tokens: каждая var() определена", () => {
  const used = new Set([...theme.matchAll(/var\((--[\w-]+)/g)].map((match) => match[1]));
  const defined = new Set([...tokens.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]));
  const missing = [...used].filter((name) => !defined.has(name));
  assert.deepEqual(missing, []);
});

test("tokens: rgba-композиция границ валидна", () => {
  assert.match(tokens, /--color-ink-rgb:\s*\d+,\s*\d+,\s*\d+;/);
  assert.match(tokens, /--border:\s*rgba\(var\(--color-ink-rgb\),\s*[\d.]+\);/);
});

test("tokens: rgba(var()) ссылается на компоненты через запятую", () => {
  const refs = [...tokens.matchAll(/rgba\(var\((--[\w-]+)\),/g)].map((match) => match[1]);
  assert.ok(refs.length > 0, "нет rgba(var()) — проверка потеряла смысл");
  for (const name of new Set(refs)) {
    const declaration = tokens.match(new RegExp(`${name}:\\s*([^;]+);`));
    assert.ok(declaration, `нет объявления ${name}`);
    assert.match(declaration[1].trim(), /^\d+,\s*\d+,\s*\d+$/, `${name} должен быть через запятую`);
  }
});

test("tokens: theme.css — только компоненты", () => {
  assert.doesNotMatch(theme, /^:root\s*\{/m);
  assert.match(theme, /Iteration Board Kit — components/);
});

test("bundle: tokens + components в одном CSS", () => {
  const bundle = readTheme();
  assert.match(bundle, /--color-paper-50:/);
  assert.match(bundle, /\.hero h1/);
  assert.ok(bundle.indexOf("--color-paper-50") < bundle.indexOf(".hero h1"));
});
