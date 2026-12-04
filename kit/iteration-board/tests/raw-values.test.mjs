import assert from "node:assert/strict";
import test from "node:test";

import { checkRawValues, sourceFiles } from "../../../tools/integrations/raw-values/check.mjs";

test("raw values: в теме нет сырых цветов", () => {
  const findings = checkRawValues(sourceFiles());
  assert.deepEqual(findings, []);
});

test("raw values: hex и rgba ловятся", () => {
  const findings = checkRawValues([
    { path: "a.css", content: ".a { color: #fff; background: rgba(0,0,0,.5); }" },
  ]);
  assert.equal(findings.length, 1);
  assert.deepEqual(findings[0].values, ["#fff", "rgba("]);
});

test("raw values: tokens.css не сканируется", () => {
  const paths = sourceFiles().map((file) => file.path);
  assert.ok(paths.every((path) => !path.endsWith("tokens.css")));
});
