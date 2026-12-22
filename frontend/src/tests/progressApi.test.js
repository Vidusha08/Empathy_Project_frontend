import assert from "node:assert/strict";
import test from "node:test";
import { completeItem } from "../api/progressApi.js";

test("chatbot reflection completion includes its verified assessment receipt", async () => {
  const originalFetch = globalThis.fetch;
  const originalLocalStorage = globalThis.localStorage;
  let capturedRequest;
  globalThis.localStorage = { getItem: () => null };
  globalThis.fetch = async (url, options) => {
    capturedRequest = { url, options };
    return {
      ok: true,
      json: async () => ({ completed_item_ids: ["activity_01_02"] }),
    };
  };

  try {
    await completeItem(
      "skill_01",
      "activity_01_02",
      "activity",
      "chatbot",
      undefined,
      {
        reflection_text: "I noticed my breathing slow down.",
        assessment_interaction_id: "assessment-interaction-1",
      },
      {
        objectiveId: "obj_01_02",
        completionItem: { completion_policy: "reflection_receipt" },
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalLocalStorage === undefined) {
      delete globalThis.localStorage;
    } else {
      globalThis.localStorage = originalLocalStorage;
    }
  }

  assert.equal(capturedRequest.url, "http://localhost:5000/api/progress/item-complete");
  assert.deepEqual(JSON.parse(capturedRequest.options.body), {
    skill_id: "skill_01",
    item_id: "activity_01_02",
    source: "chatbot",
    item_type: "activity",
    objective_id: "obj_01_02",
    reflection_text: "I noticed my breathing slow down.",
    assessment_interaction_id: "assessment-interaction-1",
  });
});

test("activity preview completion sends assigned objective through the shared endpoint", async () => {
  const originalFetch = globalThis.fetch;
  const originalLocalStorage = globalThis.localStorage;
  let capturedRequest;
  globalThis.localStorage = { getItem: () => null };
  globalThis.fetch = async (url, options) => {
    capturedRequest = { url, options };
    return {
      ok: true,
      json: async () => ({ completed: true, completed_item_ids: ["reflection_06_01"] }),
    };
  };

  try {
    await completeItem(
      "skill_06",
      "reflection_06_01",
      "reflection",
      "activity_preview",
      undefined,
      { reflection_text: "I noticed how I responded to the situation." },
      {
        objectiveId: "obj_06_01",
        completionItem: { completion_policy: "reflection_receipt" },
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalLocalStorage === undefined) {
      delete globalThis.localStorage;
    } else {
      globalThis.localStorage = originalLocalStorage;
    }
  }

  assert.equal(capturedRequest.url, "http://localhost:5000/api/progress/item-complete");
  assert.deepEqual(JSON.parse(capturedRequest.options.body), {
    skill_id: "skill_06",
    item_id: "reflection_06_01",
    source: "activity_preview",
    item_type: "reflection",
    objective_id: "obj_06_01",
    reflection_text: "I noticed how I responded to the situation.",
  });
});

test("HTTP 423 completion errors retain the SafetyGate payload", async () => {
  const originalFetch = globalThis.fetch;
  const originalLocalStorage = globalThis.localStorage;
  const safetyPayload = {
    safety: true,
    access_restricted: true,
    restriction_active: true,
    completed: false,
  };
  globalThis.localStorage = { getItem: () => null };
  globalThis.fetch = async () => ({
    ok: false,
    status: 423,
    json: async () => safetyPayload,
  });

  try {
    await assert.rejects(
      completeItem(
        "skill_06",
        "reflection_06_01",
        "reflection",
        "activity_preview",
        undefined,
        undefined,
        { completionItem: { completion_policy: "reflection_receipt" } },
      ),
      (error) => error.status === 423 && error.data.access_restricted === true,
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalLocalStorage === undefined) {
      delete globalThis.localStorage;
    } else {
      globalThis.localStorage = originalLocalStorage;
    }
  }
});

test("multiple-choice completion sends the versioned evidence envelope", async () => {
  const originalFetch = globalThis.fetch;
  const originalLocalStorage = globalThis.localStorage;
  let capturedBody;
  globalThis.localStorage = { getItem: () => null };
  globalThis.fetch = async (_url, options) => {
    capturedBody = JSON.parse(options.body);
    return { ok: true, json: async () => ({ completed: true }) };
  };

  try {
    await completeItem(
      "skill_03",
      "activity_03_02",
      "activity",
      "activity_preview",
      undefined,
      undefined,
      {
        completionItem: {
          completion_policy: "multiple_choice",
          completion_evidence_version: 1,
          questions: [{ id: "q_1", options: ["A", "B"], answer: "B" }],
        },
        completionEvidencePayload: { selectedOptions: { q_1: "B" } },
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalLocalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalLocalStorage;
  }

  assert.deepEqual(capturedBody.completion_evidence, {
    version: 1,
    kind: "multiple_choice",
    payload: { answers: { q_1: "B" } },
  });
  assert.equal("answers" in capturedBody, false);
});

test("unsupported ID-only and playback-only completion attempts are rejected before HTTP", async () => {
  const originalLocalStorage = globalThis.localStorage;
  const originalFetch = globalThis.fetch;
  let requestCount = 0;
  globalThis.localStorage = { getItem: () => null };
  globalThis.fetch = async () => {
    requestCount += 1;
    return { ok: true, json: async () => ({}) };
  };

  try {
    await assert.rejects(
      completeItem(
        "skill_03",
        "unsupported_activity",
        "activity",
        "activity_preview",
        undefined,
        undefined,
        { completionItem: { completion_policy: "unsupported" } },
      ),
      /no supported completion evidence schema/,
    );
    await assert.rejects(
      completeItem(
        "skill_01",
        "video_01_01",
        "video",
        "activity_preview",
        undefined,
        undefined,
        {
          completionItem: {
            completion_policy: "video_check",
            completion_check: { questions: [] },
          },
        },
      ),
      /Answers are required/,
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalLocalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalLocalStorage;
  }

  assert.equal(requestCount, 0);
});

test("interactive evidence excludes free-text reflections from non-reflection requests", async () => {
  const originalFetch = globalThis.fetch;
  const originalLocalStorage = globalThis.localStorage;
  let capturedBody;
  globalThis.localStorage = { getItem: () => null };
  globalThis.fetch = async (_url, options) => {
    capturedBody = JSON.parse(options.body);
    return { ok: true, json: async () => ({ completed: true }) };
  };

  try {
    await completeItem(
      "skill_01",
      "activity_01_01_viva_bodymap",
      "activity",
      "skills_page",
      undefined,
      { reflection_text: "Private reflection text" },
      {
        completionItem: {
          completion_policy: "interactive",
          activity_mode: "body_map_sensation",
        },
        completionEvidencePayload: { body_parts: ["chest"], sensations: ["warmth"] },
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalLocalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalLocalStorage;
  }

  assert.deepEqual(capturedBody.completion_evidence.payload, {
    body_parts: ["chest"],
    sensations: ["warmth"],
  });
  assert.equal("reflection_text" in capturedBody, false);
});

test("drag-and-drop completion preserves canonical placements in the shared envelope", async () => {
  const originalFetch = globalThis.fetch;
  const originalLocalStorage = globalThis.localStorage;
  let capturedBody;
  globalThis.localStorage = { getItem: () => null };
  globalThis.fetch = async (_url, options) => {
    capturedBody = JSON.parse(options.body);
    return { ok: true, json: async () => ({ completed: true }) };
  };

  try {
    await completeItem(
      "skill_08",
      "Activity_08_02",
      "activity",
      "skills_page",
      undefined,
      undefined,
      {
        completionItem: {
          completion_policy: "drag_drop",
          activity_mode: "multi_bucket_drag_drop",
          buckets: ["Noticing suffering", "Empathic concern"],
          items: [
            { id: "stmt_1", correct_bucket: "Noticing suffering" },
            { id: "stmt_2", correct_bucket: "Empathic concern" },
          ],
        },
        completionEvidencePayload: {
          placements: {
            stmt_1: "Noticing suffering",
            stmt_2: "Empathic concern",
          },
        },
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalLocalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalLocalStorage;
  }

  assert.deepEqual(capturedBody.completion_evidence, {
    version: 1,
    kind: "drag_drop",
    payload: {
      placements: {
        stmt_1: "Noticing suffering",
        stmt_2: "Empathic concern",
      },
    },
  });
});

test("content_read completion sends reading acknowledgement evidence", async () => {
  const originalFetch = globalThis.fetch;
  const originalLocalStorage = globalThis.localStorage;
  let capturedBody;
  globalThis.localStorage = { getItem: () => null };
  globalThis.fetch = async (_url, options) => {
    capturedBody = JSON.parse(options.body);
    return { ok: true, json: async () => ({ completed: true }) };
  };

  try {
    await completeItem(
      "skill_01",
      "content_01_01",
      "text",
      "skills_page",
      { acknowledged: true },
      undefined,
      {
        objectiveId: "obj_01_01",
        completionItem: {
          item_id: "content_01_01",
          type: "text",
          completion_policy: "content_read",
        },
        completionEvidencePayload: { acknowledged: true },
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalLocalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalLocalStorage;
  }

  assert.deepEqual(capturedBody.completion_evidence, {
    version: 1,
    kind: "content_read",
    payload: { acknowledged: true },
  });
});

test("video_watch completion sends watched evidence and rejects unwatched", async () => {
  const originalFetch = globalThis.fetch;
  const originalLocalStorage = globalThis.localStorage;
  let capturedBody;
  globalThis.localStorage = { getItem: () => null };
  globalThis.fetch = async (_url, options) => {
    capturedBody = JSON.parse(options.body);
    return { ok: true, json: async () => ({ completed: true }) };
  };

  try {
    await assert.rejects(
      completeItem(
        "skill_01",
        "video_01_01",
        "video",
        "skills_page",
        undefined,
        undefined,
        {
          completionItem: {
            item_id: "video_01_01",
            type: "video",
            completion_policy: "video_watch",
          },
          completionEvidencePayload: { watched: false },
        },
      ),
      /Finish watching the video/,
    );

    await completeItem(
      "skill_01",
      "video_01_01",
      "video",
      "skills_page",
      undefined,
      undefined,
      {
        objectiveId: "obj_01_01",
        completionItem: {
          item_id: "video_01_01",
          type: "video",
          completion_policy: "video_watch",
        },
        completionEvidencePayload: { watched: true },
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalLocalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalLocalStorage;
  }

  assert.deepEqual(capturedBody.completion_evidence, {
    version: 1,
    kind: "video_watch",
    payload: { watched: true },
  });
});

test("video_watch upgrades stale video_check policy when no questions exist and watched is true", async () => {
  const originalFetch = globalThis.fetch;
  const originalLocalStorage = globalThis.localStorage;
  let capturedBody;
  globalThis.localStorage = { getItem: () => null };
  globalThis.fetch = async (_url, options) => {
    capturedBody = JSON.parse(options.body);
    return { ok: true, json: async () => ({ completed: true }) };
  };

  try {
    await completeItem(
      "skill_01",
      "video_01_01",
      "video",
      "chatbot",
      undefined,
      undefined,
      {
        objectiveId: "obj_01_01",
        completionItem: {
          item_id: "video_01_01",
          type: "video",
          completion_policy: "video_check",
        },
        completionEvidencePayload: { watched: true },
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalLocalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalLocalStorage;
  }

  assert.deepEqual(capturedBody.completion_evidence, {
    version: 1,
    kind: "video_watch",
    payload: { watched: true },
  });
});
