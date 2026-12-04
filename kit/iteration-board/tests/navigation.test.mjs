import assert from "node:assert/strict";
import test from "node:test";

import {
  MENU_MODES,
  NAVIGATION,
  NAV_EXAMPLES,
  PLACEMENTS,
  renderHeader,
  validateNav,
} from "../src/navigation/registry.mjs";

test("реестр: четыре placement и три режима меню", () => {
  assert.deepEqual(PLACEMENTS, ["sidebar", "topbar", "floating", "compact"]);
  assert.deepEqual(MENU_MODES, ["tree", "tabs", "pills"]);
  for (const placement of PLACEMENTS) {
    const entry = NAVIGATION.placements[placement];
    assert.ok(entry.title, `${placement}: нет названия`);
    assert.ok(entry.description, `${placement}: нет описания`);
    assert.ok(Array.isArray(entry.css) && entry.css.length > 0, `${placement}: нет CSS-классов`);
  }
  for (const mode of MENU_MODES) {
    assert.ok(NAVIGATION.menuModes[mode].title, `${mode}: нет названия`);
  }
});

test("topbar: бренд, меню табами и действия", () => {
  const html = renderHeader({
    placement: "topbar",
    brand: { label: "Кит", href: "index.html", badge: "v0.4" },
    menu: { mode: "tabs", label: "Меню", items: NAV_EXAMPLES.tabs.items },
    actions: NAV_EXAMPLES.actions,
  });

  assert.match(html, /class="hdr hdr--topbar"/);
  assert.match(html, /hdr__brand" href="index.html">Кит/);
  assert.match(html, /hdr__badge">v0\.4/);
  assert.match(html, /menu menu--tabs/);
  assert.match(html, /menu__tab is-current" href="#overview" aria-current="page">Обзор/);
  assert.match(html, /hdr__actions/);
  assert.doesNotMatch(html, /hdr__toggle/);
});

test("sidebar: бренд, дерево и кнопка drawer без JS", () => {
  const html = renderHeader({
    placement: "sidebar",
    brand: { label: "Кит", href: "index.html" },
    menu: { mode: "tree", label: "Меню", items: NAV_EXAMPLES.tree.items },
  });

  assert.match(html, /class="hdr hdr--sidebar" data-nav/);
  assert.match(html, /menu menu--tree/);
  assert.match(html, /<details class="menu__group">/);
  assert.match(html, /<summary>/);
  assert.match(html, /menu__link is-current" href="#overview" aria-current="page">Обзор/);
  assert.match(html, /hdr__toggle" type="button" aria-expanded="false" aria-controls="nav-panel">Меню/);
  assert.match(html, /<nav id="nav-panel" class="menu menu--tree"/);
  assert.equal((html.match(/id="nav-panel"/g) || []).length, 1);
});

test("floating и compact дают свои классы", () => {
  const floating = renderHeader({
    placement: "floating",
    brand: { label: "Кит" },
    menu: { mode: "pills", items: NAV_EXAMPLES.pills.items },
  });
  assert.match(floating, /hdr--floating/);
  assert.match(floating, /menu menu--pills/);
  assert.match(floating, /menu__pill is-current"/);
  assert.match(floating, /<nav id="nav-panel" class="menu menu--pills"/);

  const compact = renderHeader({
    placement: "compact",
    brand: { label: "Кит" },
    menu: { mode: "tabs", items: NAV_EXAMPLES.tabs.items },
  });
  assert.match(compact, /hdr--compact/);
});

test("экранирует label и href", () => {
  const html = renderHeader({
    placement: "topbar",
    brand: { label: "<Кит>", href: '"x"' },
    menu: { mode: "pills", items: [{ label: "<А>", href: "'y'", active: true }] },
  });
  assert.match(html, /&lt;Кит&gt;/);
  assert.match(html, /&quot;x&quot;/);
  assert.match(html, /&lt;А&gt;/);
  assert.match(html, /'y'/);
});

test("validateNav: валидный конфиг даёт ноль ошибок", () => {
  const errors = validateNav({
    placement: "sidebar",
    brand: { label: "Кит", href: "index.html" },
    menu: {
      mode: "tree",
      label: "Меню",
      items: [
        { label: "Обзор", href: "#overview", active: true },
        { label: "Разделы", children: [{ label: "Блоки", href: "#blocks" }] },
      ],
    },
    actions: [{ label: "Действие", href: "#action" }],
  });
  assert.deepEqual(errors, []);
});

test("validateNav: неизвестный placement, mode и поле падают", () => {
  const errors = validateNav({ placement: "floats", menu: { mode: "chips", items: [{ label: "А" }] }, unknown: 1 });
  const messages = errors.map((error) => error.message).join("\n");
  assert.match(messages, /placement: допустимо sidebar/);
  assert.match(messages, /mode: допустимо tree/);
  assert.match(messages, /unknown: неизвестное поле/);
});

test("validateNav: пункт без label и пункт без menu падают", () => {
  const errors = validateNav({ menu: { mode: "pills", items: [{ href: "#x" }, { label: "А", typo: 1 }] } });
  const messages = errors.map((error) => error.message).join("\n");
  assert.match(messages, /items\[0\]\.label: обязательное поле/);
  assert.match(messages, /items\[1\]\.typo: неизвестное поле/);
});

test("validateNav: пустой массив items и отсутствие menu падают", () => {
  const empty = validateNav({ menu: { mode: "tabs", items: [] } });
  assert.match(empty.map((error) => error.message).join("\n"), /items: нужен хотя бы один пункт/);

  const noMenu = validateNav({ placement: "topbar" });
  assert.match(noMenu.map((error) => error.message).join("\n"), /nav\.menu: ожидается объект/);
});

test("примеры навигации проходят валидацию", () => {
  for (const placement of PLACEMENTS) {
    const errors = validateNav({
      placement,
      brand: NAV_EXAMPLES.brand,
      menu: { mode: "tree", label: "Меню", items: NAV_EXAMPLES.tree.items },
      actions: NAV_EXAMPLES.actions,
    });
    assert.deepEqual(errors, [], `${placement}: пример не прошёл валидацию`);
  }
});