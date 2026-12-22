import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { normalizeMarkdownText } from "../utils/markdownFormat.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const chatMessageSource = fs.readFileSync(
  path.resolve(__dirname, "../components/chat/ChatMessage.jsx"),
  "utf8",
);

test("normalizeMarkdownText unescapes accidental backslash-escaped Markdown characters", () => {
  const raw = "\\### What can help\n\\* **Take a break:** Step away for 5 minutes.\n\\_Keep going\\_";
  const normalized = normalizeMarkdownText(raw);
  assert.equal(
    normalized,
    "### What can help\n* **Take a break:** Step away for 5 minutes.\n_Keep going_",
  );
});

test("normalizeMarkdownText preserves normal Markdown and handles empty input", () => {
  const clean = "### Study Tips\n- **Focus:** One topic at a time.";
  assert.equal(normalizeMarkdownText(clean), clean);
  assert.equal(normalizeMarkdownText(""), "");
  assert.equal(normalizeMarkdownText(null), "");
});

test("ChatMessage renders assistant content with ReactMarkdown and normalizeMarkdownText", () => {
  assert.match(chatMessageSource, /import ReactMarkdown from "react-markdown";/);
  assert.match(chatMessageSource, /normalizeMarkdownText\(content\)/);
});
