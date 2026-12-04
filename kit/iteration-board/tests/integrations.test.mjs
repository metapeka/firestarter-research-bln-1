import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const here = dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(
  readFileSync(join(here, "..", "examples", "integrations", "data.json"), "utf8"),
);
const html = readFileSync(
  join(here, "..", "examples", "integrations", "index.html"),
  "utf8",
);

const entries = data.entries;
const REQUIRED = [
  "id",
  "title",
  "source",
  "sourceUrl",
  "license",
  "layer",
  "status",
  "date",
  "what",
  "before",
  "after",
  "files",
  "disable",
  "remove",
  "risk",
];

test("реестр: записи полные и с уникальными ID", () => {
  assert.ok(Array.isArray(entries));
  assert.ok(entries.length >= 8, "в реестре меньше 8 записей");

  const ids = new Set();
  for (const entry of entries) {
    for (const key of REQUIRED) {
      assert.ok(entry[key], `${entry.id ?? "?"}: пустое поле ${key}`);
    }
    assert.ok(Array.isArray(entry.files) && entry.files.length > 0, `${entry.id}: нет files`);
    assert.match(entry.sourceUrl, /^https:\/\/github\.com\//, `${entry.id}: sourceUrl`);
    assert.match(entry.date, /^\d{4}-\d{2}-\d{2}$/, `${entry.id}: date`);
    assert.ok(!ids.has(entry.id), `${entry.id}: повтор ID`);
    ids.add(entry.id);
  }
});

test("реестр: статусы и слои из перечня", () => {
  const statuses = new Set(["active", "planned", "disabled", "rejected"]);
  const layers = new Set(["tokens", "checks", "docs", "behavior"]);
  for (const entry of entries) {
    assert.ok(statuses.has(entry.status), `${entry.id}: статус ${entry.status}`);
    assert.ok(layers.has(entry.layer), `${entry.id}: слой ${entry.layer}`);
    assert.ok(entry.disable, `${entry.id}: нет disable`);
    assert.ok(entry.remove, `${entry.id}: нет remove`);
  }
});

test("страница: каждая запись выведена", () => {
  assert.match(html, /Вики интеграций/);
  assert.match(html, /data\.json/);
  for (const entry of entries) {
    assert.match(html, new RegExp(entry.id), `на странице нет ${entry.id}`);
    assert.match(html, new RegExp(entry.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});

test("страница: без мусора", () => {
  assert.doesNotMatch(html, /\[object Object\]/);
  assert.doesNotMatch(html, /\bundefined\b/);
  assert.doesNotMatch(html, /\bNaN\b/);
});
