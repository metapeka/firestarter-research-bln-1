import assert from "node:assert/strict";
import test from "node:test";

import { LAYOUTS, LAYOUT_TYPES, renderLayout } from "../src/layouts/registry.mjs";

test("реестр содержит четыре лейаута", () => {
  assert.deepEqual(LAYOUT_TYPES, ["board", "document", "dashboard", "detail"]);
  for (const type of LAYOUT_TYPES) {
    const layout = LAYOUTS[type];
    assert.equal(layout.type, type);
    assert.equal(layout.status, "stable");
    assert.ok(layout.description, `${type}: нет описания`);
    assert.ok(Array.isArray(layout.css) && layout.css.length > 0, `${type}: нет CSS-классов`);
    assert.ok(Array.isArray(layout.slots) && layout.slots.length > 0, `${type}: нет слотов`);
    assert.equal(typeof layout.render, "function", `${type}: нет рендера`);
  }
});

test("board: сайдбар, группы ссылок и main", () => {
  const html = renderLayout("board", {
    nav: {
      label: "Меню",
      groups: [
        {
          title: "Разделы",
          links: [
            { label: "Дом", href: "#main", active: true },
            { label: "Ещё", href: "#more" },
          ],
        },
      ],
    },
    content: "<p>Контент</p>",
  });

  assert.match(html, /class="layout layout--board"/);
  assert.match(html, /aria-label="Меню"/);
  assert.match(html, /nav__title">Разделы/);
  assert.match(html, /class="nav__link is-current" href="#main">Дом/);
  assert.match(html, /<main class="layout__main" id="main">/);
  assert.match(html, /Контент/);
});

test("board: экранирует подписи и href", () => {
  const html = renderLayout("board", {
    nav: { groups: [{ links: [{ label: "<Дом>", href: '"x"' }] }] },
    content: "ok",
  });

  assert.match(html, /&lt;Дом&gt;/);
  assert.match(html, /&quot;x&quot;/);
});

test("document: одна колонка", () => {
  const html = renderLayout("document", { content: "<p>Текст</p>" });

  assert.match(html, /layout--document/);
  assert.match(html, /<main class="layout__main" id="main">/);
  assert.match(html, /Текст/);
  assert.doesNotMatch(html, /<aside/);
});

test("dashboard: верхнее меню и сетка", () => {
  const html = renderLayout("dashboard", {
    topbar: { title: "Сводка", links: [{ label: "Дом", href: "#main" }] },
    content: "<section>Панель</section>",
  });

  assert.match(html, /layout--dashboard/);
  assert.match(html, /topbar__title">Сводка/);
  assert.match(html, /topbar__nav/);
  assert.match(html, /class="layout__grid"/);
  assert.match(html, /Панель/);
});

test("detail: контент и правая колонка", () => {
  const html = renderLayout("detail", {
    content: "<p>Контент</p>",
    aside: "<p>Сбоку</p>",
    asideLabel: "Связанное",
  });

  assert.match(html, /layout--detail/);
  assert.match(html, /class="layout__body"/);
  assert.match(html, /class="layout__aside" aria-label="Связанное"/);
  assert.match(html, /Сбоку/);
  assert.match(html, /Контент/);
  assert.ok(
    html.indexOf("<header") < html.indexOf('class="layout__body"'),
    "шапка должна идти до сетки контента",
  );
  assert.doesNotMatch(
    html.slice(html.indexOf('class="layout__body"')),
    /<header/,
    "шапка не должна быть элементом сетки контента",
  );
});

test("неизвестный лейаут — ошибка", () => {
  assert.throws(() => renderLayout("mystery"), /Неизвестный лейаут/);
});
