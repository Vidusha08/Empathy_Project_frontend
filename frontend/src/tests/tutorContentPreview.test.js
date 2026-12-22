import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  getUnreadLearningContentItems,
  resolveCanonicalLearningContent,
  shouldRestoreSessionFlow,
} from "../utils/chatbotStepFlow.js";
import { completeItem } from "../api/progressApi.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const chatMessageSource = fs.readFileSync(
  path.resolve(__dirname, "../components/chat/ChatMessage.jsx"),
  "utf8",
);
const chatPageSource = fs.readFileSync(
  path.resolve(__dirname, "../pages/ChatPage.jsx"),
  "utf8",
);

test("resolveCanonicalLearningContent resolves skill title, objective title, and single or multiple items", () => {
  const skillDetail = {
    skill_id: "skill_01",
    skill_title: "Calming the Body and Mind",
    objectives: [
      {
        objective_id: "obj_01_01",
        objective_title: "Body Literacy – Recognize bodily sensations and emotional states.",
        learning_content: [
          {
            item_id: "content_01_01",
            type: "text",
            title: "Body Literacy and the Body Mind Connection",
            content: "Our minds and bodies are like a car engine.",
          },
          {
            item_id: "content_01_01_extra",
            type: "text",
            title: "Noticing Signals Early",
            sections: [{ heading: "Signals", content: "Heart rate and breathing." }],
          },
        ],
      },
    ],
  };

  const resolved = resolveCanonicalLearningContent({
    skillDetail,
    skillId: "skill_01",
    objectiveId: "obj_01_01",
  });

  assert.equal(resolved.skillId, "skill_01");
  assert.equal(resolved.objectiveId, "obj_01_01");
  assert.equal(resolved.skillTitle, "Calming the Body and Mind");
  assert.equal(
    resolved.objectiveTitle,
    "Body Literacy – Recognize bodily sensations and emotional states.",
  );
  assert.equal(resolved.items.length, 2);
  assert.equal(resolved.items[0].item_id, "content_01_01");
  assert.equal(resolved.items[0].completion_policy, "content_read");
  assert.equal(resolved.items[1].item_id, "content_01_01_extra");
});

test("resolveCanonicalLearningContent falls back to backend learning_context items when skillDetail is absent", () => {
  const resolved = resolveCanonicalLearningContent({
    skill: { id: "skill_02", title: "Attention and Self-Awareness" },
    learningObjective: {
      id: "obj_02_01",
      title: "Mindful Attention",
    },
    fallbackContent: [
      {
        item_id: "content_02_01",
        type: "text",
        title: "Training Attention",
        content: "Noticing where your attention goes.",
      },
    ],
  });

  assert.equal(resolved.skillTitle, "Attention and Self-Awareness");
  assert.equal(resolved.objectiveTitle, "Mindful Attention");
  assert.equal(resolved.items.length, 1);
  assert.equal(resolved.items[0].item_id, "content_02_01");
  assert.equal(resolved.items[0].progress_item_type, "text");
});

test("getUnreadLearningContentItems skips already completed items to prevent duplicate completion calls", () => {
  const items = [
    { item_id: "content_01_01", title: "Part 1" },
    { item_id: "content_01_02", title: "Part 2" },
  ];
  const completed = new Set(["content_01_01"]);
  const unread = getUnreadLearningContentItems(items, completed);
  assert.equal(unread.length, 1);
  assert.equal(unread[0].item_id, "content_01_02");
});

test("completeItem sends content_read evidence for learning_content identically to ContentPage", async () => {
  const requests = [];
  const originalFetch = globalThis.fetch;
  const originalLocalStorage = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  };
  globalThis.fetch = async (url, options = {}) => {
    requests.push({
      url: String(url),
      method: options.method || "GET",
      body: options.body ? JSON.parse(options.body) : null,
    });
    return {
      ok: true,
      status: 200,
      json: async () => ({
        progress: {
          skill_id: "skill_01",
          completed_item_ids: ["content_01_01"],
          percentage: 25,
        },
      }),
    };
  };

  try {
    await completeItem(
      "skill_01",
      "content_01_01",
      "text",
      "chatbot",
      undefined,
      undefined,
      {
        objectiveId: "obj_01_01",
        completionItem: {
          item_id: "content_01_01",
          type: "text",
          completion_policy: "content_read",
          completion_evidence_version: 1,
        },
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.localStorage = originalLocalStorage;
  }

  assert.equal(requests.length, 1);
  assert.match(requests[0].url, /\/api\/progress\/item-complete$/);
  assert.equal(requests[0].method, "POST");
  assert.deepEqual(requests[0].body, {
    skill_id: "skill_01",
    item_id: "content_01_01",
    source: "chatbot",
    item_type: "text",
    objective_id: "obj_01_01",
    completion_evidence: {
      version: 1,
      kind: "content_read",
      payload: { acknowledged: true },
    },
  });
});

test("ChatMessage and ChatPage wire direct_answer -> content_preview -> Mark as Read progress flow", () => {
  assert.match(
    chatMessageSource,
    /Would you like to read the lesson content for this skill and objective\?/,
  );
  assert.match(chatMessageSource, /visibleFlowAction === "content_preview"/);
  assert.match(chatMessageSource, /Mark as Read/);
  assert.match(chatPageSource, /flowAction: "content_preview"/);
  assert.match(chatPageSource, /action === "content_preview"/);
  assert.match(chatPageSource, /item\.type \|\| "text"/);
});

test("shouldRestoreSessionFlow restores unread content_preview on refresh and skips completed content_preview", () => {
  const savedFlow = {
    flowAction: "content_preview",
    learningContent: [{ item_id: "content_01_01" }, { item_id: "content_01_02" }],
  };
  assert.equal(shouldRestoreSessionFlow(savedFlow, new Set()), true);
  assert.equal(shouldRestoreSessionFlow(savedFlow, new Set(["content_01_01"])), true);
  assert.equal(
    shouldRestoreSessionFlow(savedFlow, new Set(["content_01_01", "content_01_02"])),
    false,
  );
  assert.match(chatPageSource, /learningContent: resolved\.items/);
});
