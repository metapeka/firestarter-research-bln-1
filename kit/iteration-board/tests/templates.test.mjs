import assert from "node:assert/strict";
import test from "node:test";

import {
  TEMPLATES,
  TEMPLATE_TYPES,
  renderTemplate,
  validateTemplateData,
} from "../src/templates/registry.mjs";

const md = (text) => `<p>${text}</p>`;

test("реестр содержит семь шаблонов", () => {
  assert.deepEqual(TEMPLATE_TYPES, [
    "overview",
    "list",
    "detail",
    "roadmap",
    "iterations",
    "help",
    "settings",
  ]);
  for (const type of TEMPLATE_TYPES) {
    const tpl = TEMPLATES[type];
    assert.equal(tpl.type, type);
    assert.equal(tpl.status, "stable");
    assert.ok(tpl.description, `${type}: нет описания`);
    assert.ok(typeof tpl.layout === "string" && tpl.layout, `${type}: нет каркаса`);
    assert.ok(Array.isArray(tpl.css) && tpl.css.length > 0, `${type}: нет CSS-классов`);
    assert.ok(tpl.example, `${type}: нет примера`);
    assert.equal(typeof tpl.build, "function", `${type}: нет build`);
  }
});

test("все примеры шаблонов валидны и рендерятся", () => {
  for (const type of TEMPLATE_TYPES) {
    const errors = validateTemplateData(type, TEMPLATES[type].example);
    assert.deepEqual(errors, [], `${type}: пример невалиден`);
    const html = renderTemplate(type, TEMPLATES[type].example, { markdown: md });
    assert.match(html, /layout--/, `${type}: нет лейаута`);
    assert.match(html, /hdr hdr--/, `${type}: нет шапки`);
    assert.match(html, /menu/, `${type}: нет меню`);
    assert.match(html, /detail-head/, `${type}: нет заголовка`);
    assert.match(html, /footer/, `${type}: нет подвала`);
  }
});

test("renderTemplate: рендер overview даёт stats, cards, callout, footer", () => {
  const html = renderTemplate(
    "overview",
    {
      title: "Обзор",
      highlights: [{ value: "12", label: "блоков" }],
      sections: [{ title: "Блоки", text: "Реестр.", href: "#x", status: "done" }],
      note: "Заметка.",
    },
    { markdown: md },
  );

  assert.match(html, /class="hdr hdr--topbar"/);
  assert.match(html, /menu menu--tabs/);
  assert.match(html, /class="stats"/);
  assert.match(html, /class="cards"/);
  assert.match(html, /class="[^"]*callout/);
  assert.match(html, /class="footer"/);
});

test("renderTemplate: list собирается на board с сайдбаром и фильтрами", () => {
  const html = renderTemplate(
    "list",
    {
      title: "Список",
      showFilters: true,
      items: [
        { id: "01", number: "01", title: "Один", status: "done", meta: ["a"] },
        { id: "02", number: "02", title: "Два", status: "active" },
      ],
    },
    { markdown: md },
  );

  assert.match(html, /layout--board/);
  assert.match(html, /class="hdr hdr--sidebar"/);
  assert.match(html, /menu menu--tree/);
  assert.match(html, /class="filters"/);
  assert.match(html, /class="cards"/);
  assert.match(html, /data-status="done"/);
});

test("renderTemplate: detail кладёт aside в правую колонку", () => {
  const html = renderTemplate(
    "detail",
    {
      title: "Деталь",
      items: [{ text: "Пункт", status: "done" }],
      aside: [{ label: "Обзор", href: "index.html", status: "done" }],
    },
    { markdown: md },
  );

  assert.match(html, /layout--detail/);
  assert.match(html, /class="layout__aside"/);
  assert.match(html, /class="checklist"/);
});

test("renderTemplate: aside рендерится как HTML, а не [object Object]", () => {
  const html = renderTemplate(
    "detail",
    {
      title: "Деталь",
      items: [],
      aside: [{ label: "Обзор", href: "index.html", status: "done" }],
    },
    { markdown: md },
  );
  assert.match(html, /class="aside"/);
  assert.match(html, /aside__item" href="index\.html"/);
  assert.doesNotMatch(html, /\[object Object\]/);
});

test("renderTemplate: roadmap строит график и чек-листы этапов", () => {
  const html = renderTemplate(
    "roadmap",
    {
      title: "Роадмап",
      showGraph: true,
      phases: [
        {
          number: "0",
          title: "Процесс",
          items: [
            { text: "Дашборд", status: "done" },
            { text: "Эталон", status: "planned" },
          ],
        },
      ],
    },
    { markdown: md },
  );

  assert.match(html, /class="graph"/);
  assert.match(html, /class="checklist"/);
  assert.match(html, /0\. Процесс/);
  assert.match(html, /50/, "готовность 1/2 — 50%");
});

test("renderTemplate: help собирает табы, settings — таблицу и warn", () => {
  const help = renderTemplate(
    "help",
    { title: "Помощь", sections: [{ title: "А", body: "текст" }], note: "врезка" },
    { markdown: md },
  );
  assert.match(help, /class="tabs"/);
  assert.match(help, /role="tab"/);

  const settings = renderTemplate(
    "settings",
    {
      title: "Настройки",
      options: [{ label: "Тема", value: "paper" }],
      warn: "Осторожно.",
    },
    { markdown: md },
  );
  assert.match(settings, /class="table"/);
  assert.match(settings, /callout callout--warn/);
});

test("validateTemplateData: обязательное поле title", () => {
  const errors = validateTemplateData("overview", { highlights: [] });
  assert.match(errors.map((error) => error.message).join("\n"), /data\.title: обязательное поле/);
});

test("validateTemplateData: неизвестное поле шаблона падает", () => {
  const errors = validateTemplateData("list", { title: "X", items: [{ title: "А" }], bogus: 1 });
  assert.match(errors.map((error) => error.message).join("\n"), /data\.bogus: неизвестное поле шаблона/);
});

test("validateTemplateData: неизвестный статус падает", () => {
  const errors = validateTemplateData("overview", {
    title: "X",
    sections: [{ title: "А", status: "mystery" }],
  });
  assert.match(errors.map((error) => error.message).join("\n"), /data\.sections\[0\]\.status: допустимо done/);
});

test("renderTemplate: detail с type выводит значок типа и секции-табы", () => {
  const html = renderTemplate(
    "detail",
    {
      title: "Фича",
      type: "feature",
      items: [{ text: "Пункт", status: "done" }],
      sections: [
        { title: "Гипотеза", body: "Текст гипотезы." },
        { title: "Решение", body: "Текст решения." },
      ],
    },
    { markdown: md },
  );
  assert.match(html, /badge badge--plain">фича</);
  assert.match(html, /class="tabs"/);
  assert.match(html, /role="tab"/);
  assert.match(html, /Гипотеза/);
  assert.match(html, /Решение/);
});

test("renderTemplate: исследование и фича собираются одним шаблоном detail", () => {
  const feature = renderTemplate("detail", { title: "Ф", type: "feature", items: [] }, { markdown: md });
  const research = renderTemplate("detail", { title: "И", type: "research", items: [] }, { markdown: md });
  assert.match(feature, /фича/);
  assert.match(research, /исследование/);
  assert.match(feature, /layout--detail/);
  assert.match(research, /layout--detail/);
});

test("validateTemplateData: недопустимый type падает", () => {
  const errors = validateTemplateData("detail", { title: "X", type: "mystery" });
  assert.match(errors.map((error) => error.message).join("\n"), /data\.type: допустимо design, feature, research, ops/);
});

test("validateTemplateData: секция без title или body падает", () => {
  const errors = validateTemplateData("detail", {
    title: "X",
    sections: [{ title: "Гипотеза" }],
  });
  assert.match(errors.map((error) => error.message).join("\n"), /sections\[0\]\.body: обязательное поле/);
});

test("renderTemplate: неизвестный шаблон бросает ошибку", () => {
  assert.throws(() => renderTemplate("mystery", {}), /Неизвестный шаблон/);
});

test("renderTemplate: невалидные данные бросают ошибку с деталями", () => {
  assert.throws(() => renderTemplate("overview", { title: "X", bogus: 1 }), /невалидны/);
});