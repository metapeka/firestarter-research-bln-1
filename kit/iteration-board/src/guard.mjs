/**
 * Iteration Board Kit — защита от расползания (фаза 6).
 *
 * Проверяет собранное тело страницы, а не тему: палитра и типографика
 * живут только в theme.css.
 *
 * Нарушения:
 *   - hex-цвет в атрибуте разметки или <style>-блок в теле;
 *   - undefined / NaN в тексте, атрибуте или inline-стиле;
 *   - [object Object] — след объекта, попавшего в строку вместо значения.
 *
 * Код-спаны (<code>, <pre>) исключены из проверки текста: в документации
 * можно называть сами токены. Атрибуты и inline-стили проверяются всегда.
 *
 * Тема подставляется оболочкой отдельно, поэтому её hex сюда не попадают.
 */

const HEX = /#[0-9a-fA-F]{3,8}\b/g;
const STYLE_TAG = /<style\b/i;
const CODE_BLOCK = /<(code|pre)\b[^>]*>[\s\S]*?<\/\1>/gi;
const ATTRIBUTE = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const SKIP_HEX_ATTRS = new Set(["href", "id"]);
const OBJECT_VALUE = /\[object Object\]/;
const MISSING_TEXT = />\s*(undefined|NaN)\s*</;
const MISSING_ATTRIBUTE = /=\s*["'](undefined|NaN)["']/;
const MISSING_STYLE = /:\s*(undefined|NaN)\s*(?:[;%]|$)/;

export function scanBody(html) {
  const body = String(html ?? "");
  const literalBody = body.replace(CODE_BLOCK, "");
  const issues = [];
  if (STYLE_TAG.test(body)) {
    issues.push("в теле страницы <style>: CSS живёт только в theme.css");
  }
  for (const match of body.matchAll(ATTRIBUTE)) {
    const name = match[1];
    const value = match[2] ?? match[3] ?? "";
    if (!SKIP_HEX_ATTRS.has(name.toLowerCase())) {
      for (const hex of value.match(HEX) ?? []) {
        issues.push(`hex-цвет ${hex} в атрибуте ${name}: палитра живёт в theme.css`);
      }
    }
    if (name.toLowerCase() === "style" && MISSING_STYLE.test(value)) {
      issues.push(`undefined/NaN в inline-стиле: ${value.trim()}`);
    }
  }
  if (OBJECT_VALUE.test(literalBody)) issues.push("[object Object] в разметке: значение не сериализовано");
  if (MISSING_TEXT.test(literalBody)) issues.push("undefined/NaN в тексте: значение не задано");
  if (MISSING_ATTRIBUTE.test(body)) issues.push("undefined/NaN в атрибуте: значение не задано");
  return issues;
}

export function assertCleanBody(html) {
  const issues = scanBody(html);
  if (issues.length > 0) {
    throw new Error(`Контракт страницы нарушен:\n- ${issues.join("\n- ")}`);
  }
  return html;
}
