# AGENTS.md — firestarter_research_bln_1

- `kit/iteration-board` — vendored из `rksh-design-system@6d18a80`; не править, обновлять копией.
- `ROADMAP.md` в корне — источник правды по этапам.
- `research-driver-services-2026-12-02.md` — исходное исследование.
- Нужны Node 22+ и pandoc 3.x.
- Сборка борда: `node kit/iteration-board/bin/board.mjs roadmap --source ROADMAP.md --out roadmap.html`
- Проверка: `node kit/iteration-board/bin/board.mjs roadmap --source ROADMAP.md --out roadmap.html --check`
- После правок `ROADMAP.md` пересобирать `roadmap.html` и гонять `--check`.
