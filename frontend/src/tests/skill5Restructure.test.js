import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { filterContentPageSkill } from "../utils/contentPageFilter.js";
import { detectActivityRendererType, isActivityDataComplete } from "../utils/embeddedActivityMeta.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentSkillsPath = path.resolve(
  __dirname,
  "../../../../New-Empathy-Project/Empathy-project New/output/content_skills.json",
);

function loadSkill5() {
  const skills = JSON.parse(fs.readFileSync(contentSkillsPath, "utf8"));
  return skills.find((s) => s.skill_id === "skill_05");
}

test("Skill 5 has five objectives in exact order and preserves content on filter", () => {
  const skill5 = loadSkill5();
  assert.ok(skill5);
  assert.deepEqual(
    skill5.objectives.map((o) => [o.objective_id, o.objective_title]),
    [
      ["obj_05_01", "Define Bias"],
      ["obj_05_02", "Identify what all human beings have in common"],
      ["obj_05_03", "Explain impartiality and common humanity"],
      ["obj_05_04", "Identify explicit and implicit bias and techniques to weaken them"],
      ["obj_05_05", "Practice tools to cultivate impartiality"],
    ],
  );

  const filtered = filterContentPageSkill(skill5);
  assert.equal(filtered.objectives.length, 5);
  for (let i = 0; i < 5; i++) {
    assert.ok(filtered.objectives[i].learning_content.length > 0, `Objective ${i + 1} learning_content preserved`);
    assert.ok(filtered.objectives[i].reflection, `Objective ${i + 1} reflection preserved`);
  }
});

test("Skill 5 activities and reflections map to valid renderers with complete data", () => {
  const skill5 = loadSkill5();
  const byId = Object.fromEntries(skill5.objectives.map((o) => [o.objective_id, o]));

  const mindMap = byId.obj_05_02.activities.find((a) => a.item_id === "activity_05_01");
  assert.equal(detectActivityRendererType(mindMap), "interactive_html");
  assert.equal(isActivityDataComplete(mindMap), true);
  assert.equal(mindMap.rendering_method, "html");
  assert.equal(mindMap.content_path, "/activities/skill_05/activity_05_01.html");

  const matching = byId.obj_05_03.activities.find((a) => a.item_id === "activity_05_02");
  assert.equal(detectActivityRendererType(matching), "interactive_html");
  assert.equal(isActivityDataComplete(matching), true);
  assert.equal(matching.rendering_method, "html");
  assert.equal(matching.content_path, "/activities/skill_05/activity_05_02.html");

  for (const obj of skill5.objectives) {
    assert.equal(detectActivityRendererType(obj.reflection), "reflection_text");
    assert.equal(isActivityDataComplete(obj.reflection), true);
  }
});

function createMockElement(tagName) {
  return {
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
}

function findAll(node, predicate, acc = []) {
  if (!node) return acc;
  if (predicate(node)) acc.push(node);
  for (const child of node.children || []) {
    findAll(child, predicate, acc);
  }
  return acc;
}

test("Sort the Concepts (activity_05_02) embeds Lumi activity_05_01, gates completion on 100% score, and updates progress", () => {
  const htmlPath = path.resolve(__dirname, "../../public/activities/skill_05/activity_05_02.html");
  const lumiPath = path.resolve(__dirname, "../../public/Lumi/skill_05/activity_05_01.html");
  const enginePath = path.resolve(__dirname, "../../public/activities/shared/activity-engine.js");
  assert.equal(fs.existsSync(lumiPath), true, "Lumi/skill_05/activity_05_01.html must exist");

  const lumiHtml = fs.readFileSync(lumiPath, "utf8");
  assert.ok(lumiHtml.includes("LUMI_H5P_RESULT"), "Lumi H5P file must post LUMI_H5P_RESULT to parent");
  assert.ok(lumiHtml.includes("SKILL8_ACTIVITY_COMPLETE"), "Lumi H5P file must post SKILL8_ACTIVITY_COMPLETE when passed");

  const html = fs.readFileSync(htmlPath, "utf8");
  const configMatch = html.match(/window\.ACTIVITY_CONFIG\s*=\s*(\{[\s\S]*?\});/);
  assert.ok(configMatch, "Expected window.ACTIVITY_CONFIG in activity_05_02.html");
  const config = JSON.parse(configMatch[1]);

  assert.equal(config.item_id, "activity_05_02");
  assert.equal(config.lumi_src, "/Lumi/skill_05/activity_05_01.html");
  assert.equal(config.require_h5p_completion, true);

  const root = createMockElement("div");
  root.attributes.id = "activity-root";
  const postedMessages = [];
  const windowListeners = {};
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
    document: mockDocument,
    location: { origin: "http://localhost" },
    addEventListener(event, handler) {
      windowListeners[event] = windowListeners[event] || [];
      windowListeners[event].push(handler);
    },
    parent: {
      postMessage(msg, targetOrigin) {
        postedMessages.push({ msg, targetOrigin });
      },
    },
  };
  mockWindow.window = mockWindow;

  const engineCode = fs.readFileSync(enginePath, "utf8");
  vm.runInNewContext(engineCode, {
    window: mockWindow,
    document: mockDocument,
    Math,
    Object,
    Array,
    String,
    Boolean,
  });

  const getProgressBar = () => findAll(root, (n) => n.attributes.role === "progressbar")[0];
  const iframe = findAll(root, (n) => n.tagName === "IFRAME")[0];
  assert.ok(iframe, "Expected Lumi iframe");
  assert.equal(iframe.src, "/Lumi/skill_05/activity_05_01.html");
  assert.equal(getProgressBar().attributes["aria-valuenow"], "0");

  // Manual completion button must not exist for score-gated H5P embed
  const manualButtons = findAll(root, (n) => n.tagName === "BUTTON");
  assert.equal(manualButtons.length, 0);

  // Failing H5P submission (4/6) updates progress to 67% and does NOT complete
  (windowListeners.message || []).forEach((fn) =>
    fn({
      origin: "http://localhost",
      data: { type: "LUMI_H5P_RESULT", itemId: "activity_05_02", score: 4, maxScore: 6, passed: false },
    }),
  );
  assert.equal(getProgressBar().attributes["aria-valuenow"], "67");
  assert.equal(postedMessages.length, 0, "Failing score must NOT complete the activity");

  // Passing H5P submission (6/6) updates progress to 100% and emits SKILL8_ACTIVITY_COMPLETE
  (windowListeners.message || []).forEach((fn) =>
    fn({
      origin: "http://localhost",
      data: { type: "LUMI_H5P_RESULT", itemId: "activity_05_02", score: 6, maxScore: 6, passed: true },
    }),
  );
  assert.equal(getProgressBar().attributes["aria-valuenow"], "100");
  assert.equal(postedMessages.length, 1);
  assert.equal(postedMessages[0].msg.type, "SKILL8_ACTIVITY_COMPLETE");
  assert.equal(postedMessages[0].msg.itemId, "activity_05_02");
  assert.equal(postedMessages[0].msg.completionEvidencePayload.completed, true);
  assert.equal(postedMessages[0].msg.completionEvidencePayload.score, 6);
  assert.equal(postedMessages[0].msg.completionEvidencePayload.total, 6);
  assert.equal(postedMessages[0].msg.completionEvidencePayload.percentage, 100);
});
