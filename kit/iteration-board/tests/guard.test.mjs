import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { scanBody } from "../src/guard.mjs";
import { renderShell } from "../src/shell.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const examplesDir = join(here, "..", "examples");

const bodyOf = (html) => html.match(/<body[^>]*>([\s\S]*)<\/body>/)?.[1] ?? "";

test("guard: чистое тело не даёт нарушений", () => {
  assert.deepEqual(
    scanBody('<section class="stats" aria-label="Сводка"><div class="stat"><b>6</b><span>итераций</span></div></section>'),
    [],
  );
});

test("guard: hex в атрибуте — нарушение", () => {
  const issues = scanBody('<span style="color:#e8602c">акцент</span>');
  assert.equal(issues.length, 1);
  assert.match(issues[0], /hex-цвет #e8602c/);
});

test("guard: якорь #abc в href — не цвет", () => {
  assert.deepEqual(scanBody('<a href="#abc">раздел</a>'), []);
});

test("guard: hex в произвольном атрибуте — нарушение", () => {
  const issues = scanBody('<svg><rect fill="#ffffff"/></svg>');
  assert.equal(issues.length, 1);
  assert.match(issues[0], /fill/);
});

test("guard: <style> в теле — нарушение", () => {
  const issues = scanBody("<style>.x{color:red}</style><p>текст</p>");
  assert.match(issues.join("\n"), /CSS живёт только в theme\.css/);
});

test("guard: [object Object] — нарушение", () => {
  const issues = scanBody('<p class="lead">[object Object]</p>');
  assert.match(issues.join("\n"), /\[object Object\]/);
});

test("guard: undefined и NaN в тексте — нарушение", () => {
  assert.match(scanBody("<td>undefined</td>").join("\n"), /undefined\/NaN в тексте/);
  assert.match(scanBody("<td>NaN</td>").join("\n"), /undefined\/NaN в тексте/);
});

test("guard: undefined и NaN в атрибуте и стиле — нарушение", () => {
  assert.match(scanBody('<div aria-valuenow="NaN"></div>').join("\n"), /undefined\/NaN в атрибуте/);
  assert.match(scanBody('<span style="width:NaN%"></span>').join("\n"), /undefined\/NaN в inline-стиле/);
});

test("guard: код-спан может называть токены", () => {
  assert.deepEqual(
    scanBody("<p>Значения <code>undefined</code>, <code>NaN</code> и <code>[object Object]</code> — ошибка.</p>"),
    [],
  );
});

test("renderShell: чистое тело оборачивается, грязное — падает", () => {
  const clean = renderShell({ pageTitle: "Т", body: "<p>ok</p>" });
  assert.match(clean, /<p>ok<\/p>/);
  assert.throws(
    () => renderShell({ pageTitle: "Т", body: '<span style="color:#fff">x</span>' }),
    /Контракт страницы нарушен/,
  );
});

test("guard: собранные примеры кита чистые", () => {
  const pages = [
    "kitchen-sink/index.html",
    "catalog/index.html",
    "layouts/index.html",
    "navigation/index.html",
    "templates/index.html",
    "task-types/index.html",
    "config/index.html",
    "config/list.html",
    "config/detail.html",
    "yandex-ops/index.html",
    "yandex-ops/roadmap.html",
    "yandex-ops/experiment.html",
    "yandex-ops/infrastructure.html",
  ];
  for (const page of pages) {
    const html = readFileSync(join(examplesDir, page), "utf8");
    assert.deepEqual(scanBody(bodyOf(html)), [], `${page}: нарушения контракта`);
  }
});
