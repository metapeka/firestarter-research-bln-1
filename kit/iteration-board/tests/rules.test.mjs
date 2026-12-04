import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const data = JSON.parse(readFileSync(join(here, "..", "rules.json"), "utf8"));
const rules = data.rules;
const doc = readFileSync(join(root, "docs", "iteration-system", "RULES.md"), "utf8");
const component = readFileSync(
  join(root, "docs", "iteration-system", "templates", "component.md"),
  "utf8",
);
const pattern = readFileSync(
  join(root, "docs", "iteration-system", "templates", "pattern.md"),
  "utf8",
);

test("rules: 24 правила с уникальными ID", () => {
  assert.equal(rules.length, 24);
  const ids = new Set();
  for (const rule of rules) {
    assert.ok(rule.id, "нет id");
    assert.ok(rule.title, `${rule.id}: нет title`);
    assert.ok(rule.severity, `${rule.id}: нет severity`);
    assert.ok(rule.area, `${rule.id}: нет area`);
    assert.ok(rule.mode, `${rule.id}: нет mode`);
    assert.ok(rule.check, `${rule.id}: нет check`);
    assert.ok(rule.good, `${rule.id}: нет good`);
    assert.ok(rule.bad, `${rule.id}: нет bad`);
    assert.ok(!ids.has(rule.id), `${rule.id}: повтор`);
    ids.add(rule.id);
  }
});

test("rules: перечни severity, mode и area", () => {
  const severity = new Set(["error", "warn", "info"]);
  const mode = new Set(["auto", "manual"]);
  const area = new Set(["tokens", "a11y", "structure", "docs", "motion", "icons", "content"]);
  for (const rule of rules) {
    assert.ok(severity.has(rule.severity), `${rule.id}: severity`);
    assert.ok(mode.has(rule.mode), `${rule.id}: mode`);
    assert.ok(area.has(rule.area), `${rule.id}: area`);
  }
});

test("rules: каждый ID описан в RULES.md", () => {
  for (const rule of rules) {
    assert.match(doc, new RegExp(`\\b${rule.id}\\b`), `в RULES.md нет ${rule.id}`);
  }
});

test("templates: обязательные разделы компонента и паттерна", () => {
  for (const heading of ["Identity", "Anatomy", "States", "Accessibility", "Edge cases"]) {
    assert.match(component, new RegExp(`^## ${heading}`, "m"), `component: нет ${heading}`);
  }
  for (const heading of ["Problem", "Solution", "Anatomy", "Behavior", "Examples"]) {
    assert.match(pattern, new RegExp(`^## ${heading}`, "m"), `pattern: нет ${heading}`);
  }
});
