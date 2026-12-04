/**
 * Iteration Board Kit — компоненты темы, которые не являются блоками.
 *
 * flow — цикл итерации на дашборде. Разметка одна: её используют
 * сборщик дашборда и компонентный снапшот.
 */
import { escapeHtml } from "./blocks/registry.mjs";

export const FLOW_STEPS = [
  { title: "Гипотеза", note: "одна на круг" },
  { title: "База", note: "коммит и снапшоты" },
  { title: "Работа", note: "чек-лист и журнал" },
  { title: "Показ", note: "артефакт и вопросы" },
  { title: "Решение", note: "итог и запись" },
];

export function renderFlow(steps = FLOW_STEPS, label = "Цикл итерации") {
  const items = steps
    .map(
      (step, index) =>
        `  <li><span class="flow__num">${index + 1}</span><b>${escapeHtml(step.title)}</b><small>${escapeHtml(step.note)}</small></li>`,
    )
    .join("\n");
  return `<ol class="flow" aria-label="${escapeHtml(label)}">\n${items}\n</ol>`;
}
