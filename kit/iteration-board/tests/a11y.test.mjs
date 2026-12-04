import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { checkA11y } from "../src/a11y.mjs";

const page = (body) => [{ name: "index", body }];

test("a11y: корректная страница проходит", () => {
  const body = `
<header><nav id="nav-panel"><a href="#">Меню</a></nav></header>
<main id="main">
  <button type="button" aria-controls="nav-panel">Меню</button>
  <img src="x.png" alt="">
  <a href="#top">Ссылка</a>
  <div class="table-scroll"><table><thead><tr><th>Колонка</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table></div>
</main>
<footer><a href="#">Подвал</a></footer>`;
  assert.deepEqual(checkA11y(page(body)), []);
});

test("a11y: aria-controls без id — ошибка", () => {
  const errors = checkA11y(page('<main><button aria-controls="missing">X</button></main>'));
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /aria-controls="missing"/);
});

test("a11y: aria-labelledby проверяет все id", () => {
  const errors = checkA11y(
    page('<main><div id="a"></div><button aria-labelledby="a c">X</button></main>'),
  );
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /aria-labelledby="c"/);
});

test("a11y: img без alt — ошибка, пустой alt валиден", () => {
  assert.equal(checkA11y(page('<main><img src="x"></main>')).length, 1);
  assert.deepEqual(checkA11y(page('<main><img src="x" alt=""></main>')), []);
});

test("a11y: button без имени — ошибка, aria-label валиден", () => {
  assert.equal(checkA11y(page("<main><button></button></main>")).length, 1);
  assert.deepEqual(checkA11y(page('<main><button aria-label="Закрыть"></button></main>')), []);
});

test("a11y: ссылка с img alt валидна, пустая — нет", () => {
  assert.deepEqual(checkA11y(page('<main><a href="#"><img src="x" alt="Дом"></a></main>')), []);
  assert.equal(checkA11y(page('<main><a href="#"></a></main>')).length, 1);
});

test("a11y: main должен быть один", () => {
  assert.match(checkA11y(page("<div></div>"))[0].message, /один main/);
  assert.match(checkA11y(page("<main></main><main></main>"))[0].message, /один main/);
});

test("a11y: header после main и footer до main — ошибки", () => {
  const errors = checkA11y(page("<footer></footer><main></main><header></header>"));
  assert.equal(errors.length, 2);
});

test("a11y: таблица без th и без .table-scroll — две ошибки", () => {
  const errors = checkA11y(page("<main><table><tr><td>1</td></tr></table></main>"));
  assert.equal(errors.length, 2);
  assert.ok(errors.some((error) => /table без th/.test(error.message)));
  assert.ok(errors.some((error) => /table-scroll/.test(error.message)));
  assert.deepEqual(
    checkA11y(
      page(
        '<main><div class="table-scroll"><table><tr><th>K</th></tr></table></div></main>',
      ),
    ),
    [],
  );
});

test("a11y: тема не гасит outline и имеет focus-visible", () => {
  const theme = readFileSync(new URL("../src/theme.css", import.meta.url), "utf8");
  assert.doesNotMatch(theme, /outline\s*:\s*none/i);
  assert.match(theme, /:focus-visible/);
});
