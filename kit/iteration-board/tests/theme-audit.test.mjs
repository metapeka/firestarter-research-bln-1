import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { auditThemes } from "../../../tools/integrations/theme-audit/audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const tokens = readFileSync(join(here, "..", "src", "tokens.css"), "utf8");

test("theme audit: три темы, обязательные токены на месте", () => {
  const { rows, failures, required } = auditThemes(tokens);
  assert.equal(rows.length, 3);
  assert.equal(required, 37);
  assert.deepEqual(failures, []);
  for (const row of rows) assert.equal(row.missing.length, 0);
});

test("theme audit: tier leakage ловится", () => {
  const broken = `
    :root { --color-x: #000; --card-bg: var(--color-x); --text: #000; }
    [data-theme="dark"] { --card-bg: var(--color-x); }
    [data-theme="high-contrast"] { --card-bg: var(--color-x); }
  `;
  const { failures } = auditThemes(broken);
  assert.ok(failures.some((item) => item.startsWith("tier leakage")));
});
