import { execFileSync } from "node:child_process";
import { renderShell } from "./shell.mjs";

const STATUS = {
  done: { mark: "[x]", label: "сделано", className: "done" },
  partial: { mark: "[~]", label: "частично", className: "partial" },
  planned: { mark: "[ ]", label: "план", className: "planned" },
  rejected: { mark: "[—]", label: "снято", className: "rejected" },
};

const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function markdown(text) {
  if (!text.trim()) return "";
  try {
    return execFileSync("pandoc", ["-f", "gfm", "-t", "html5", "--wrap=none"], {
      input: text,
      encoding: "utf8",
    })
      .replace(/<table>/g, '<div class="table-scroll"><table>')
      .replace(/<\/table>/g, "</table></div>");
  } catch {
    throw new Error("pandoc не найден. Установи pandoc или запусти сборку там, где он есть.");
  }
}

const inline = (text) =>
  markdown(text)
    .replace(/^<p>/, "")
    .replace(/<\/p>\s*$/, "")
    .trim();

function boldValue(text, label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.match(new RegExp(`\\*\\*${escaped}:?\\*\\*\\s*(.+)`))?.[1]?.trim() ?? "";
}

function boldBlock(text, label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = text.match(
    new RegExp(`\\*\\*${escaped}:?\\*\\*\\s*([\\s\\S]*?)(?=\\n\\s*\\n|\\n\\*\\*|\\nПрогресс:|$)`),
  );
  return match?.[1]?.trim().replace(/\s+/g, " ") ?? "";
}

function firstParagraph(text) {
  const blocks = text.split(/\n\s*\n/);
  for (const block of blocks) {
    const line = block.trim();
    if (!line) continue;
    if (line.startsWith("**") || line.startsWith("```") || line.startsWith("|") || line.startsWith("- ")) continue;
    return line.replace(/\s+/g, " ");
  }
  return "";
}

function checklistOf(text) {
  const items = [...text.matchAll(/^\s*-\s+\[([ x~—])\]\s+(.+)$/gm)];
  return {
    done: items.filter((item) => item[1] === "x").length,
    total: items.length,
  };
}

function statusOf(marks, checklist) {
  if (checklist.total > 0) {
    if (checklist.done === checklist.total) return "done";
    if (checklist.done > 0) return "partial";
    return marks.includes("—") ? "rejected" : "planned";
  }
  if (marks.includes("x")) return "done";
  if (marks.includes("~")) return "partial";
  if (marks.includes("—")) return "rejected";
  return "planned";
}

function splitSections(lines) {
  const sections = [];
  let current = null;
  let inFence = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (!inFence && /^##\s+/.test(line)) {
      current = { title: line.replace(/^##\s+/, "").trim(), lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    }
  }
  return sections;
}

function buildPhase({ number, title, body, marks, hypothesis, content = body }) {
  const checklist = checklistOf(body);
  const status = statusOf(marks, checklist);
  const score = checklist.total === 0 ? 0 : Math.round((checklist.done / checklist.total) * 100);
  const summary = hypothesis ?? firstParagraph(body);

  return {
    number,
    title,
    status,
    hypothesis: summary,
    checklist,
    score,
    body: markdown(content),
    search: `${number} ${title} ${summary}`.toLowerCase(),
  };
}

function parsePhases(sectionLines) {
  const phases = [];
  let current = null;
  let inFence = false;
  for (const line of sectionLines) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (!inFence && /^###\s+/.test(line)) {
      current = { heading: line.replace(/^###\s+/, "").trim(), lines: [] };
      phases.push(current);
    } else if (current) {
      current.lines.push(line);
    }
  }

  return phases.map((phase, index) => {
    const marks = [...phase.heading.matchAll(/\[([x~— ])\]/g)].map((match) => match[1]);
    const parts = phase.heading.split(/\s+—\s+/);
    const titlePart = parts.length > 1 && /\[[x~— ]\]/.test(parts.slice(1).join(" ")) ? parts[0] : phase.heading;
    const numberMatch = titlePart.match(/^(\d+(?:\.\d+)?)\.\s*/);
    const number = numberMatch?.[1] ?? String(index + 1);
    const title = titlePart.replace(/^(\d+(?:\.\d+)?)\.\s*/, "").trim();
    const body = phase.lines.join("\n").trim();

    return buildPhase({ number, title, body, marks });
  });
}

const PHASE_TITLE = /^(?:этап|фаза|phase)\s+(\d+(?:\.\d+)?)\s*[.:)]?\s*(.*)$/i;

function parsePhaseSection(section) {
  const marks = [...section.title.matchAll(/\[([x~— ])\]/g)].map((match) => match[1]);
  const heading = section.title.replace(/\s*\[[x~— ]\]\s*/g, " ").trim();
  const match = heading.match(PHASE_TITLE);
  const number = match?.[1] ?? "";
  const title = (match?.[2] ?? heading).replace(/^[—–-]\s*/, "").trim();
  const body = section.lines.join("\n").trim();
  const goal = boldBlock(body, "Цель");
  const content = goal ? body.replace(/^\s*\*\*Цель:\*\*[^\n]*(?:\n(?!\s*\n)[^\n]*)*\n*/, "").trim() : body;

  return buildPhase({ number, title, body, content, marks, hypothesis: goal || firstParagraph(body) });
}

function parseFlatPhase(section, index) {
  return buildPhase({
    number: String(index + 1),
    title: section.title,
    body: section.lines.join("\n").trim(),
    marks: [],
    hypothesis: "",
  });
}

const NAV_TITLE = /^(?:навигация|страницы|nav|navigation)$/i;

function parseNav(lines) {
  const links = [];
  for (const line of lines) {
    for (const match of line.matchAll(/(!?)\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      if (match[1]) continue;
      links.push({ label: match[2].trim(), href: match[3].trim() });
    }
  }
  return links;
}

export function parseRoadmap(text, { source = "", fallbackTitle = "Roadmap" } = {}) {
  const lines = String(text).replace(/\r\n/g, "\n").split("\n");
  const titleIndex = lines.findIndex((line) => /^#\s+/.test(line));
  const title = titleIndex === -1 ? fallbackTitle : lines[titleIndex].replace(/^#\s+/, "").trim();
  const firstH2 = lines.findIndex((line) => /^##\s+/.test(line));
  const intro = lines.slice(titleIndex + 1, firstH2 === -1 ? lines.length : firstH2).join("\n");

  const lead = boldBlock(intro, "Где мы сейчас") || firstParagraph(intro);
  const legend = boldBlock(intro, "Легенда");
  const progress = intro.match(/^Прогресс:\s*(.+)$/m)?.[1]?.trim() ?? "";

  const sections = splitSections(lines);
  const navSection = sections.find((section) => NAV_TITLE.test(section.title.trim()));
  const nav = navSection ? parseNav(navSection.lines) : [];
  const structuredSection =
    sections.find((section) => /этап/i.test(section.title) && section.lines.some((line) => /^###\s+/.test(line))) ||
    sections.find((section) => section.lines.some((line) => /^###\s+/.test(line)));
  const phaseSections = structuredSection
    ? []
    : sections.filter((section) => PHASE_TITLE.test(section.title.replace(/\s*\[[x~— ]\]\s*/g, " ").trim()));
  const flatSections = structuredSection || phaseSections.length > 0
    ? []
    : sections.filter(
        (section) => section !== navSection && checklistOf(section.lines.join("\n")).total > 0,
      );
  const phases = structuredSection
    ? parsePhases(structuredSection.lines)
    : phaseSections.length > 0
      ? phaseSections.map(parsePhaseSection)
      : flatSections.map(parseFlatPhase);
  const extras = sections
    .filter(
      (section) =>
        section !== navSection &&
        section !== structuredSection &&
        !phaseSections.includes(section) &&
        !flatSections.includes(section),
    )
    .map((section, index) => ({
      index,
      title: section.title,
      html: markdown(section.lines.join("\n")),
    }))
    .filter((section) => section.html.trim());

  const done = phases.filter((phase) => phase.status === "done").length;
  const partial = phases.filter((phase) => phase.status === "partial").length;
  const planned = phases.filter((phase) => phase.status === "planned").length;
  const rejected = phases.filter((phase) => phase.status === "rejected").length;
  const checklistDone = phases.reduce((sum, phase) => sum + phase.checklist.done, 0);
  const checklistTotal = phases.reduce((sum, phase) => sum + phase.checklist.total, 0);

  const errors = [];
  if (navSection && nav.length === 0) errors.push("Навигация: нет ссылок.");
  if (phases.length === 0) errors.push("Не найдены этапы: нужны ### N. Название — [x], ## Этап N. Название или ##-секции с чек-листами.");
  for (const phase of phases) {
    if (!phase.title) errors.push(`Этап ${phase.number}: пустое название.`);
    if (!STATUS[phase.status]) errors.push(`Этап ${phase.number}: неизвестный статус ${phase.status}.`);
  }

  return {
    title,
    source,
    lead,
    legend,
    progress,
    phases,
    nav,
    extras,
    stats: { total: phases.length, done, partial, planned, rejected, checklistDone, checklistTotal },
    errors,
  };
}

export function renderRoadmap(board, { source, command }) {
  const phases = board.phases
    .map((phase) => {
      const state = STATUS[phase.status];
      return `<article class="iteration iteration--${state.className}" id="p-${phase.number}" data-status="${phase.status}" data-search="${escapeHtml(phase.search)}">
  <header class="iteration__head">
    <span class="iteration__num">${escapeHtml(phase.number)}</span>
    <div class="iteration__titles">
      <h2>${escapeHtml(phase.title)}</h2>${phase.hypothesis ? `\n      <p class="iteration__hypo">${inline(phase.hypothesis)}</p>` : ""}
    </div>
    <span class="badge badge--${state.className}">${state.mark} ${state.label}</span>
  </header>
  <div class="iteration__meta">
    <span><b>Пункты</b> ${phase.checklist.done}/${phase.checklist.total}</span>
    <span><b>Источник</b> ${escapeHtml(source)}</span>
  </div>
  <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${phase.score}" aria-label="Готовность этапа">
    <span style="width:${phase.score}%"></span>
  </div>
  ${phase.body ? `<div class="prose">${phase.body}</div>` : `<p class="iteration__empty">Нет пунктов.</p>`}
</article>`;
    })
    .join("\n");

  const nav = board.phases
    .map((phase) => {
      const state = STATUS[phase.status];
      return `<a class="nav__item nav__item--${state.className}" href="#p-${phase.number}" data-status="${phase.status}">
        <span class="nav__num">${escapeHtml(phase.number)}</span>
        <span class="nav__name">${escapeHtml(phase.title)}</span>
        <span class="nav__mark">${state.mark}</span>
      </a>`;
    })
    .join("\n");

  const extrasNav = board.extras
    .map((extra) => `<a class="nav__link" href="#x-${extra.index}">${escapeHtml(extra.title)}</a>`)
    .join("\n");

  const extras = board.extras
    .map(
      (extra) => `<section id="x-${extra.index}" class="panel">
        <h2 class="panel__title">${escapeHtml(extra.title)}</h2>
        <div class="prose">${extra.html}</div>
      </section>`,
    )
    .join("\n");

  const summary = `<section class="stats" aria-label="Сводка">
  <div class="stat"><b>${board.stats.total}</b><span>этапов</span></div>
  <div class="stat"><b>${board.stats.done}</b><span>сделано</span></div>
  <div class="stat"><b>${board.stats.partial}</b><span>частично</span></div>
  <div class="stat"><b>${board.stats.planned}</b><span>план</span></div>
  <div class="stat"><b>${board.stats.checklistDone}<i>/${board.stats.checklistTotal}</i></b><span>пунктов</span></div>
  <div class="stat"><b>${board.stats.rejected}</b><span>снято</span></div>
</section>
<div class="legend"><b>Легенда:</b> ${board.legend ? inline(board.legend) : "[x] сделано · [~] частично · [ ] не сделано · [—] снято"}</div>`;

  const body = `
    <header class="hero">
      <p class="eyebrow">роадмап</p>
      <h1>${inline(board.title)}</h1>
      ${board.lead ? `<p class="hero__lead">${inline(board.lead)}</p>` : ""}
      ${board.nav?.length ? `<nav class="roadmap-nav" aria-label="Страницы">${board.nav.map((item) => `<a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>`).join("")}</nav>` : ""}
      <div class="hero__meta">
        <span>Источник: <code>${escapeHtml(source)}</code></span>
        <span>Сборка: <code>${escapeHtml(command)}</code></span>
      </div>
    </header>

    <div class="layout">
      <aside class="nav nav--wrap" aria-label="Этапы">
        <div class="nav__title">Этапы</div>
        ${nav}
        ${extrasNav ? `<div class="nav__title">Документы</div>${extrasNav}` : ""}
      </aside>

      <main id="main">
        ${summary}
        ${phases}
        ${extras}
        <footer class="footer">
          <span>Сгенерировано из Markdown. Руками не править.</span>
          <span><code>${escapeHtml(command)} --check</code></span>
        </footer>
      </main>
    </div>`;

  return renderShell({ pageTitle: `${board.title.replace(/`/g, "")} — роадмап`, body });
}
