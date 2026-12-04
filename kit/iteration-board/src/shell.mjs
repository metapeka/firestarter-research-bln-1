import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { assertCleanBody } from "./guard.mjs";

const kitRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const templatePath = join(kitRoot, "src/template.html");
const tokensPath = join(kitRoot, "src/tokens.css");
const themePath = join(kitRoot, "src/theme.css");

export function readTheme() {
  return `${readFileSync(tokensPath, "utf8")}\n${readFileSync(themePath, "utf8")}`;
}

export function renderShell({ pageTitle, body }) {
  const cleanBody = assertCleanBody(body);
  const template = readFileSync(templatePath, "utf8");
  const theme = readTheme();
  return template
    .replace("{{PAGE_TITLE}}", () => pageTitle)
    .replace("{{STYLES}}", () => theme)
    .replace("{{BODY}}", () => cleanBody);
}

export { kitRoot, themePath };
