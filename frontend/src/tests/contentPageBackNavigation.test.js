import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { fileURLToPath } from "node:url";

const contentPagePath = fileURLToPath(new URL("../pages/ContentPage.jsx", import.meta.url));
const contentCssPath = fileURLToPath(new URL("../pages/ContentPage.css", import.meta.url));

const contentPageSource = fs.readFileSync(contentPagePath, "utf8");
const contentCssSource = fs.readFileSync(contentCssPath, "utf8");

test("BackToSkillsButton renders ArrowLeft and 'Back to Skills' inside sticky .content-back-bar", () => {
  assert.match(contentPageSource, /function BackToSkillsButton\(\{ onClick \}\)/);
  assert.match(contentPageSource, /<div className="content-back-bar">/);
  assert.match(contentPageSource, /<ArrowLeft size=\{16\}[^>]*\/>/);
  assert.match(contentPageSource, /<span>Back to Skills<\/span>/);
  assert.match(contentPageSource, /if \(selectedSkillId\) return \(\s*<div className="content-page">\s*<BackToSkillsButton onClick=\{handleBackToSkills\} \/>/);
});

test("ContentPage navigation never uses navigate(-1) and preserves Skills Main Content Page history", () => {
  assert.doesNotMatch(contentPageSource, /navigate\(-1\)|history\.back\(/);
  assert.match(contentPageSource, /setSearchParams\(nextParams, \{ state: \{ fromSkillsList: true \} \}\)/);
  assert.match(contentPageSource, /navigate\(listUrl, \{ replace: true \}\);\s*navigate\(skillUrl, \{ state: \{ fromSkillsList: true \} \}\);/);
  assert.match(contentPageSource, /const handleBackToSkills = \(\) => \{[\s\S]*?navigate\(nextSearch \? `\/content\?\$\{nextSearch\}` : "\/content"\);/);
});

test("ContentPage.css styles sticky top-left Back to Skills button without trapping sticky scroll", () => {
  assert.match(contentCssSource, /\.content-page\s*\{[^}]*overflow:\s*visible;/);
  assert.match(contentCssSource, /\.content-back-bar\s*\{[^}]*position:\s*sticky;[^}]*top:\s*12px;/);
  assert.match(contentCssSource, /\.content-back\s*\{[^}]*padding:\s*10px 16px;[^}]*border-radius:\s*999px;/);
  assert.match(contentCssSource, /\.content-back:hover\s*\{/);
});
