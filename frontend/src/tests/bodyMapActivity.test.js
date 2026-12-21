import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HTML_PATH = path.resolve(__dirname, "../../public/activities/skill_01/activity_01_01_viva_bodymap.html");
const ENGINE_PATH = path.resolve(__dirname, "../../public/activities/shared/activity-engine.js");

function createMockElement(tagName) {
  const el = {
    tagName: tagName.toUpperCase(),
    className: "",
    type: "",
    disabled: false,
    style: {},
    attributes: {},
    children: [],
    listeners: {},
    _textContent: "",
    setAttribute(name, value) {
      this.attributes[name] = String(value);
    },
    getAttribute(name) {
      return this.attributes[name] ?? null;
    },
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    addEventListener(event, handler) {
      this.listeners[event] = this.listeners[event] || [];
      this.listeners[event].push(handler);
    },
    click() {
      if (this.disabled) return;
      (this.listeners.click || []).forEach((fn) => fn({ target: this }));
    },
    set innerHTML(val) {
      if (val === "") {
        this.children = [];
        this._textContent = "";
      }
    },
    get innerHTML() {
      return "";
    },
    set textContent(val) {
      this._textContent = String(val ?? "");
    },
    get textContent() {
      const childText = this.children.map((c) => c.textContent || "").join(" ");
      return [this._textContent, childText].filter(Boolean).join(" ").trim();
    },
  };
  return el;
}

function findAll(node, predicate, acc = []) {
  if (!node) return acc;
  if (predicate(node)) acc.push(node);
  for (const child of node.children || []) {
    findAll(child, predicate, acc);
  }
  return acc;
}

function loadVivaBodyMapInstance() {
  const html = fs.readFileSync(HTML_PATH, "utf8");
  const configMatch = html.match(/window\.ACTIVITY_CONFIG\s*=\s*(\{[\s\S]*?\});/);
  assert.ok(configMatch, "Expected window.ACTIVITY_CONFIG in activity_01_01_viva_bodymap.html");
  const config = JSON.parse(configMatch[1]);

  const root = createMockElement("div");
  root.attributes.id = "activity-root";
  const postedMessages = [];

  const mockDocument = {
    getElementById(id) {
      return id === "activity-root" ? root : null;
    },
    createElement(tag) {
      return createMockElement(tag);
    },
    createTextNode(text) {
      return { tagName: "#text", children: [], textContent: String(text ?? "") };
    },
  };

  const mockWindow = {
    ACTIVITY_CONFIG: config,
    parent: {
      postMessage(msg, targetOrigin) {
        postedMessages.push({ msg, targetOrigin });
      },
    },
  };
  mockWindow.window = mockWindow;

  const engineSrc = fs.readFileSync(ENGINE_PATH, "utf8");
  vm.runInNewContext(engineSrc, {
    window: mockWindow,
    document: mockDocument,
    Object,
    Array,
    String,
    Boolean,
  });

  return { root, config, postedMessages };
}

test("Viva Voce Body Map tracks 2-step progress, supports multiple non-1:1 selections, and shows educational feedback only on completion", () => {
  const { root, postedMessages } = loadVivaBodyMapInstance();

  const getButtons = () => findAll(root, (n) => n.tagName === "BUTTON");
  const getProgressBar = () => findAll(root, (n) => n.getAttribute?.("role") === "progressbar")[0];
  const getSummary = () => findAll(root, (n) => (n.className || "").includes("act-summary--ok"))[0];
  const getSubmitButton = () => getButtons().find((b) => b.textContent === "Submit Body Map" || b.textContent === "Completed");

  // Initial state: 0% progress, submit disabled, no completion feedback
  assert.equal(getProgressBar().getAttribute("aria-valuenow"), "0");
  assert.equal(getSubmitButton().disabled, true);
  assert.equal(getSummary(), undefined);
  assert.equal(postedMessages.length, 0);

  // Select 1 body part: 50% progress, still not completed, submit still disabled
  getButtons().find((b) => b.textContent === "Heart / Chest").click();
  assert.equal(getProgressBar().getAttribute("aria-valuenow"), "50");
  assert.equal(getSubmitButton().disabled, true);
  assert.equal(getSummary(), undefined);
  assert.equal(postedMessages.length, 0);

  // Select a 2nd body part without any sensation: still 50%, submit still disabled
  getButtons().find((b) => b.textContent === "Hands / Palms").click();
  assert.equal(getProgressBar().getAttribute("aria-valuenow"), "50");
  assert.equal(getSubmitButton().disabled, true);

  // Select 3 physical sensations (non-1:1 with 2 body parts): ready to submit, not yet completed
  getButtons().find((b) => b.textContent === "Increased heart rate / pounding heart").click();
  getButtons().find((b) => b.textContent === "Butterflies or tight stomach").click();
  getButtons().find((b) => b.textContent === "Shallow or fast breathing").click();
  assert.equal(getProgressBar().getAttribute("aria-valuenow"), "90");
  assert.equal(getSubmitButton().disabled, false);
  assert.equal(getSummary(), undefined);
  assert.equal(postedMessages.length, 0);

  // Deselecting all body parts drops progress back to 50% and disables submit
  getButtons().find((b) => b.textContent === "Heart / Chest").click();
  getButtons().find((b) => b.textContent === "Hands / Palms").click();
  assert.equal(getProgressBar().getAttribute("aria-valuenow"), "50");
  assert.equal(getSubmitButton().disabled, true);

  // Re-select 2 body parts and submit
  getButtons().find((b) => b.textContent === "Heart / Chest").click();
  getButtons().find((b) => b.textContent === "Stomach").click();
  assert.equal(getSubmitButton().disabled, false);
  getSubmitButton().click();

  // Completed state: 100% progress, parent notified, educational feedback visible
  assert.equal(getProgressBar().getAttribute("aria-valuenow"), "100");
  assert.equal(getSubmitButton().textContent, "Completed");
  assert.equal(getSubmitButton().disabled, true);
  assert.equal(postedMessages.length, 1);
  assert.equal(postedMessages[0].msg.type, "SKILL8_ACTIVITY_COMPLETE");
  assert.equal(postedMessages[0].msg.itemId, "activity_01_01_viva_bodymap");
  assert.deepEqual(postedMessages[0].msg.completionEvidencePayload.body_parts, ["Heart / Chest", "Stomach"]);
  assert.equal(postedMessages[0].msg.completionEvidencePayload.sensations.length, 3);

  const summary = getSummary();
  assert.ok(summary, "Expected completion feedback summary after submission");
  assert.match(summary.textContent, /Great job noticing your body's signals!/);
  assert.match(summary.textContent, /nervousness or anticipation in different ways/);
  assert.match(summary.textContent, /Everyone experiences these sensations differently/);
  assert.doesNotMatch(summary.textContent, /Great job noticing your body sensations!/);
});
