import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localesDir = path.resolve(__dirname, "../i18n/locales");

function collectKeys(obj, prefix = "") {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectKeys(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

describe("Multilingual UI Support (English, Sinhala, Tamil)", () => {
  const en = JSON.parse(fs.readFileSync(path.join(localesDir, "en.json"), "utf8"));
  const si = JSON.parse(fs.readFileSync(path.join(localesDir, "si.json"), "utf8"));
  const ta = JSON.parse(fs.readFileSync(path.join(localesDir, "ta.json"), "utf8"));

  it("en.json, si.json, and ta.json have identical translation key sets", () => {
    const enKeys = collectKeys(en);
    const siKeys = collectKeys(si);
    const taKeys = collectKeys(ta);

    assert.deepEqual(siKeys, enKeys, "Sinhala keys must match English keys");
    assert.deepEqual(taKeys, enKeys, "Tamil keys must match English keys");
  });

  it("si.json contains valid Sinhala Unicode characters", () => {
    const raw = JSON.stringify(si);
    assert.match(raw, /[\u0D80-\u0DFF]/, "Sinhala locale must contain Sinhala Unicode characters");
  });

  it("ta.json contains valid Tamil Unicode characters", () => {
    const raw = JSON.stringify(ta);
    assert.match(raw, /[\u0B80-\u0BFF]/, "Tamil locale must contain Tamil Unicode characters");
  });

  it("i18n defaults to English, switches to Sinhala/Tamil, and persists via localStorage", async () => {
    const storage = new Map();
    globalThis.window = {
      localStorage: {
        getItem: (k) => (storage.has(k) ? storage.get(k) : null),
        setItem: (k, v) => storage.set(k, String(v)),
        removeItem: (k) => storage.delete(k),
      },
    };
    globalThis.document = { documentElement: { lang: "" } };

    const { default: i18n, LANGUAGE_STORAGE_KEY } = await import("../i18n/index.js");

    assert.equal(i18n.language, "en");
    assert.equal(globalThis.document.documentElement.lang, "en");

    await i18n.changeLanguage("si");
    assert.equal(i18n.language, "si");
    assert.equal(storage.get(LANGUAGE_STORAGE_KEY), "si");
    assert.equal(globalThis.document.documentElement.lang, "si");
    assert.equal(i18n.t("nav.dashboard"), si.nav.dashboard);

    await i18n.changeLanguage("ta");
    assert.equal(i18n.language, "ta");
    assert.equal(storage.get(LANGUAGE_STORAGE_KEY), "ta");
    assert.equal(globalThis.document.documentElement.lang, "ta");
    assert.equal(i18n.t("nav.dashboard"), ta.nav.dashboard);

    await i18n.changeLanguage("en");
    assert.equal(i18n.language, "en");
    assert.equal(storage.get(LANGUAGE_STORAGE_KEY), "en");
    assert.equal(globalThis.document.documentElement.lang, "en");
  });
});
