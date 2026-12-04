import { execFileSync } from "node:child_process";

export function renderMarkdown(text) {
  const source = String(text ?? "");
  if (!source.trim()) return "";
  try {
    return execFileSync("pandoc", ["-f", "gfm", "-t", "html5", "--wrap=none"], {
      input: source,
      encoding: "utf8",
    })
      .replace(/<table>/g, '<div class="table-scroll"><table>')
      .replace(/<\/table>/g, "</table></div>");
  } catch {
    throw new Error(
      "pandoc не найден. Установи pandoc или запусти сборку там, где он есть.",
    );
  }
}
