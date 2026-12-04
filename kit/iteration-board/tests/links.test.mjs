import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { checkLinks, extractHrefs } from "../src/links.mjs";

function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), "iblinks-"));
  const out = join(dir, "out");
  mkdirSync(out);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return { dir, out };
}

test("extractHrefs: достаёт значения href", () => {
  assert.deepEqual(extractHrefs('<a href="a.html">A</a><a href="b.html">B</a>'), ["a.html", "b.html"]);
});

test("checkLinks: внешние схемы, якоря и data: пропускаются", (t) => {
  const { out } = setup(t);
  const body =
    '<a href="https://example.com">x</a><a href="mailto:a@b.c">m</a>' +
    '<a href="#top">t</a><a href="data:,">d</a><a href="//cdn.example.com/x">c</a>';
  assert.deepEqual(checkLinks([{ name: "index", body }], { outDir: out }), []);
});

test("checkLinks: существующий файл рядом со страницей проходит", (t) => {
  const { dir, out } = setup(t);
  writeFileSync(join(dir, "docs.md"), "# docs");
  const body = '<a href="../docs.md">D</a>';
  assert.deepEqual(checkLinks([{ name: "index", body }], { outDir: out }), []);
});

test("checkLinks: битая ссылка попадает в ошибку", (t) => {
  const { out } = setup(t);
  const errors = checkLinks([{ name: "index", body: '<a href="missing.md">M</a>' }], { outDir: out });
  assert.equal(errors.length, 1);
  assert.equal(errors[0].page, "index.html");
  assert.equal(errors[0].href, "missing.md");
});

test("checkLinks: query и hash отбрасываются", (t) => {
  const { dir, out } = setup(t);
  writeFileSync(join(dir, "docs.md"), "# docs");
  const body = '<a href="../docs.md?x=1#top">D</a>';
  assert.deepEqual(checkLinks([{ name: "index", body }], { outDir: out }), []);
});

test("checkLinks: корневая ссылка считается от каталога страниц", (t) => {
  const { out } = setup(t);
  writeFileSync(join(out, "docs.md"), "# docs");
  const body = '<a href="/docs.md">D</a>';
  assert.deepEqual(checkLinks([{ name: "index", body }], { outDir: out }), []);
});

test("checkLinks: percent-encoding раскодируется", (t) => {
  const { dir, out } = setup(t);
  writeFileSync(join(dir, "my doc.md"), "# docs");
  const body = '<a href="../my%20doc.md">D</a>';
  assert.deepEqual(checkLinks([{ name: "index", body }], { outDir: out }), []);
});

test("checkLinks: дубль ссылки сообщается один раз", (t) => {
  const { out } = setup(t);
  const body = '<a href="missing.md">1</a><a href="missing.md">2</a>';
  assert.equal(checkLinks([{ name: "index", body }], { outDir: out }).length, 1);
});
