# Iteration Board Kit

Конструктор статических страниц и дашбордов: данные → шаблон или блоки → HTML
с общей темой. Разметку и CSS пишет кит, не автор страницы.

**Как пользоваться:** [`docs/kit/README.md`](../../docs/kit/README.md) — вход,
[`MODULES.md`](../../docs/kit/MODULES.md) — карта модулей,
[`PLAYBOOKS.md`](../../docs/kit/PLAYBOOKS.md) — рецепты.
Этот файл — технический справочник для того, кто копирует кит в другой проект.

**Статус:** v0.4 + фикс 2026-12-02. Фазы 0–6 и 8–9 закрыты. 144 теста.

## Требования

- Node 22+
- pandoc 3.x

## Быстрый старт

```bash
node kit/iteration-board/bin/board.mjs config --config kit/iteration-board/examples/config/board.config.json
node kit/iteration-board/bin/board.mjs check --config kit/iteration-board/examples/config/board.config.json
node kit/iteration-board/bin/board.mjs build
node kit/iteration-board/bin/board.mjs check
```

## Команды

| Команда | Что |
|---|---|
| `build` / `check` | дашборд итераций: собрать / проверить |
| `roadmap` | роадмап-борд из Markdown |
| `config` | страницы из `board.config.json` |
| `new` / `add` | добавить страницу из шаблона / блок на страницу |
| `theme` | склеить `tokens.css` + `theme.css` в один CSS |
| `check --blocks` | проверить страницу из блоков |
| `check --config` | проверить конфиг и данные шаблонов без pandoc |
| `check --links` / `--a11y` | проверить ссылки / статическую доступность |

`--root <path>` — корень проекта, если команда запускается не из него.

## Форматы входных данных

### Итерации

`<root>/docs/iterations/*/iteration.md`, `log.md`, `result.md`, `INDEX.md`,
`<root>/docs/decisions.md` и блок «Решения владельца» в `<root>/ROADMAP.md`.
Пишет `<root>/docs/iterations/dashboard.html`. `check` валидирует номер, название
и статус, затем сверяет HTML. Подробно — [`docs/iterations/README.md`](../../docs/iterations/README.md).

### Роадмап

Один Markdown-файл. Этапы — `### N. Название — [x]`, `[~]`, `[ ]`, `[—]`.
Чек-листы — `- [x]` внутри этапа. Если `###` нет, этапами считаются
`## Этап N.` / `Фаза` / `Phase`. Если этапов нет, но есть `##`-секции с
чек-листами, каждая такая секция становится этапом; секции без чек-листов
остаются панелями документов. `**Цель:**` становится подзаголовком.
Статус считается по чек-листу: всё закрыто — `[x]`, часть — `[~]`, ничего — `[ ]`.

### Навигация в роадмапе

Секция `## Навигация` (или `## Страницы`) с Markdown-ссылками рендерится компактной строкой под заголовком борда:

```md
## Навигация

- [Обзор](site/index.html)
- [Статус](site/status.html)
```

Ссылки считаются относительно выходного HTML, не исходного Markdown. `--check` проверяет, что локальные файлы существуют; внешние схемы и `#`-якоря пропускаются. Секция не попадает в обычные панели `extras`.

### Конфиг

`board.config.json`: `title`, `layout`, `header`, `theme`, `data`, `pages`.
Страница — `{ template, data }` или `{ blocks, layout? }`.
Схема — [`docs/iteration-system/CONFIG.md`](../../docs/iteration-system/CONFIG.md).

## Что внутри

| Файл | Что |
|---|---|
| `bin/board.mjs` | CLI: build, check, theme, roadmap, config, new, add |
| `src/tokens.css` | primitive → semantic → component, темы, шкалы |
| `src/theme.css` | компоненты и блоки |
| `src/shell.mjs` | оболочка и guard |
| `src/blocks/registry.mjs` | 12 блоков |
| `src/layouts/registry.mjs` | 4 лейаута |
| `src/navigation/registry.mjs` | 4 placement, 3 меню |
| `src/templates/registry.mjs` | 7 шаблонов |
| `src/config.mjs` | конфиг и валидация |
| `src/roadmap.mjs` | парсер и рендер роадмапа |
| `src/markdown.mjs` | pandoc |
| `examples/` | витрины и потребители |
| `tests/` | 139 тестов |

## Исправления

- **2026-12-02 — detail и dashboard.** В detail шапка была grid-элементом и занимала колонку контента: main уезжал вправо, aside — вниз. Теперь header снаружи, main и aside — в `.layout__body`. В dashboard блоки идут одной колонкой: stats и cards больше не сжимаются в узкую ячейку. `.stats` — `auto-fit` от 150 px. Добавлены структурный тест detail и CSS-тест лейаутов; примеры пересобраны.

## Контракт

- `board check --config` проверяет схему, блоки и данные шаблонов без рендера.
- `renderShell` прогоняет guard: hex вне темы, `<style>` в теле, `undefined`/`NaN`, `[object Object]`.
- Все гейты: `bash tools/ci.sh`; CI — `.github/workflows/ci.yml`.
- Подробно — [`docs/iteration-system/GATES.md`](../../docs/iteration-system/GATES.md).

## Offline / read-only

`board` не ходит в сеть. Единственный внешний процесс — локальный `pandoc`.
Читает каталог проекта и корень (`--root`), пишет только в output.
Проверки ничего не пишут. Подробно — [`GATES.md`](../../docs/iteration-system/GATES.md).

## Тесты

```bash
bash tools/ci.sh
```

Отдельные тесты — в `tests/`; снапшот требует `google-chrome` или `chromium`.
