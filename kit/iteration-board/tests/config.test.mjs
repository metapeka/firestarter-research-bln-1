import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  loadConfig,
  renderConfigBuild,
  renderConfigPage,
  validateConfig,
  validateConfigDeep,
} from "../src/config.mjs";

const md = (text) => `<p>${text}</p>`;

const base = {
  title: "Проект",
  layout: "document",
  header: {
    placement: "topbar",
    brand: { label: "Кит", href: "index.html" },
    menu: {
      mode: "tabs",
      items: [{ label: "Обзор", href: "index.html", active: true }],
    },
  },
  pages: {
    index: { template: "overview", data: { title: "Обзор", highlights: [{ value: "1", label: "блок" }] } },
  },
};

test("validateConfig: валидный конфиг даёт ноль ошибок", () => {
  assert.deepEqual(validateConfig(base), []);
});

test("validateConfig: неизвестное поле конфига падает", () => {
  const errors = validateConfig({ ...base, bogus: 1 });
  assert.match(errors.map((error) => error.message).join("\n"), /config\.bogus: неизвестное поле конфига/);
});

test("validateConfig: неизвестный лейаут падает", () => {
  const errors = validateConfig({ ...base, layout: "mystery" });
  assert.match(errors.map((error) => error.message).join("\n"), /config\.layout: неизвестный лейаут/);
});

test("validateConfig: неизвестный шаблон страницы падает", () => {
  const errors = validateConfig({
    ...base,
    pages: { index: { template: "nope", data: {} } },
  });
  assert.match(errors.map((error) => error.message).join("\n"), /pages\.index\.template: неизвестный шаблон/);
});

test("validateConfig: page с template и blocks вместе падает", () => {
  const errors = validateConfig({
    ...base,
    pages: { index: { template: "overview", blocks: [] } },
  });
  assert.match(errors.map((error) => error.message).join("\n"), /заданы и template, и blocks/);
});

test("validateConfig: невалидные блоки страницы падают", () => {
  const errors = validateConfig({
    ...base,
    pages: { index: { blocks: [{ type: "mystery" }] } },
  });
  assert.match(errors.map((error) => error.message).join("\n"), /неизвестный блок/);
});

test("validateConfig: невалидная шапка конфига падает", () => {
  const errors = validateConfig({
    ...base,
    header: { placement: "nope", menu: { mode: "tree", items: [{ label: "А" }] } },
  });
  assert.match(errors.map((error) => error.message).join("\n"), /placement: допустимо/);
});

test("validateConfigDeep: валидный конфиг даёт ноль ошибок", () => {
  assert.deepEqual(validateConfigDeep(base), []);
});

test("validateConfigDeep: пропущенное поле данных шаблона падает без рендера", () => {
  const errors = validateConfigDeep({
    ...base,
    pages: { index: { template: "overview", data: { highlights: [] } } },
  });
  assert.match(errors.map((error) => error.message).join("\n"), /pages\.index\.data\.title: обязательное поле/);
});

test("validateConfigDeep: общие data конфига закрывают обязательное поле", () => {
  const errors = validateConfigDeep({
    ...base,
    data: { title: "Общий заголовок" },
    pages: { index: { template: "overview", data: { highlights: [] } } },
  });
  assert.deepEqual(errors, []);
});

test("validateConfigDeep: неизвестное поле данных шаблона падает", () => {
  const errors = validateConfigDeep({
    ...base,
    pages: {
      index: {
        template: "overview",
        data: { title: "Обзор", highlights: [], bogus: 1 },
      },
    },
  });
  assert.match(errors.map((error) => error.message).join("\n"), /pages\.index\.data\.bogus: неизвестное поле шаблона/);
});

test("loadConfig: невалидные данные шаблона падают с деталями", () => {
  const dir = mkdtempSync(join(tmpdir(), "ibcfg-"));
  const path = join(dir, "board.config.json");
  writeFileSync(path, JSON.stringify({ pages: { index: { template: "overview", data: {} } } }), "utf8");
  assert.throws(() => loadConfig(path), /pages\.index\.data\.title: обязательное поле/);
  rmSync(dir, { recursive: true, force: true });
});

test("renderConfigPage: страница из шаблона оборачивается шапкой", () => {
  const html = renderConfigPage("index", base.pages.index, base, { markdown: md });
  assert.match(html, /layout--dashboard/);
  assert.match(html, /hdr hdr--topbar/);
  assert.match(html, /menu menu--tabs/);
  assert.match(html, /class="stats"/);
});

test("renderConfigPage: шапка конфига переопределяет шапку шаблона", () => {
  const config = {
    ...base,
    header: {
      placement: "topbar",
      brand: { label: "Свой бренд", href: "index.html" },
      menu: { mode: "tabs", items: [{ label: "Главная", href: "index.html", active: true }] },
    },
  };
  const html = renderConfigPage("index", base.pages.index, config, { markdown: md });
  assert.match(html, /Свой бренд/);
  assert.match(html, /Главная/);
  assert.doesNotMatch(html, />Кит</);
  assert.doesNotMatch(html, /\.\.\/catalog\/index\.html/);
});

test("renderConfigPage: страница с блоками использует layout и header", () => {
  const page = { blocks: [{ type: "callout", tone: "warn", text: "Врезка" }] };
  const html = renderConfigPage("warn", page, base, { markdown: md });
  assert.match(html, /layout--document/);
  assert.match(html, /hdr hdr--topbar/);
  assert.match(html, /class="[^"]*callout/);
});

test("renderConfigPage: страница без template и blocks бросает ошибку", () => {
  assert.throws(() => renderConfigPage("empty", {}, base, { markdown: md }), /нужен template или blocks/);
});

test("renderConfigBuild: собирает все страницы конфига", () => {
  const outputs = renderConfigBuild(base, { markdown: md });
  assert.equal(outputs.length, 1);
  assert.equal(outputs[0].name, "index");
  assert.match(outputs[0].body, /layout--dashboard/);
});

test("loadConfig: невалидный JSON бросает ошибку", () => {
  const dir = mkdtempSync(join(tmpdir(), "ibcfg-"));
  const path = join(dir, "board.config.json");
  writeFileSync(path, "{ not json", "utf8");
  assert.throws(() => loadConfig(path), /не является валидным JSON/);
  rmSync(dir, { recursive: true, force: true });
});

test("loadConfig: невалидный конфиг бросает ошибку с деталями", () => {
  const dir = mkdtempSync(join(tmpdir(), "ibcfg-"));
  const path = join(dir, "board.config.json");
  writeFileSync(path, JSON.stringify({ pages: { index: { template: "nope" } } }), "utf8");
  assert.throws(() => loadConfig(path), /невалиден/);
  rmSync(dir, { recursive: true, force: true });
});

test("loadConfig: валидный конфиг возвращает объект", () => {
  const dir = mkdtempSync(join(tmpdir(), "ibcfg-"));
  const path = join(dir, "board.config.json");
  writeFileSync(path, JSON.stringify(base), "utf8");
  const config = loadConfig(path);
  assert.equal(config.title, "Проект");
  assert.ok(config.pages.index);
  rmSync(dir, { recursive: true, force: true });
});