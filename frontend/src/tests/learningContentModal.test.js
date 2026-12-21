import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  canSubmitActivityModal,
  detectActivityRendererType,
  isActivityDataComplete,
  resolveContentActivityFromSkill,
} from "../utils/embeddedActivityMeta.js";
import {
  LEARNING_CONTENT_IMAGE_MAP,
  buildLearningContentBlocks,
  getImagesForLearningContent,
  resolvePdfImageUrl,
} from "../utils/learningContentImages.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentSkillsPath = path.resolve(
  __dirname,
  "../../../../New-Empathy-Project/Empathy-project New/output/content_skills.json",
);

function loadAllSkills() {
  return JSON.parse(fs.readFileSync(contentSkillsPath, "utf8"));
}

test("all learning_content items across all 8 skills resolve to learning_content renderer and are complete", () => {
  const skills = loadAllSkills();
  let totalItems = 0;

  for (const skill of skills) {
    for (const objective of skill.objectives || []) {
      for (const lc of objective.learning_content || []) {
        totalItems += 1;
        assert.equal(
          detectActivityRendererType(lc),
          "learning_content",
          `Expected ${skill.skill_id} / ${lc.item_id} to detect as learning_content`,
        );
        assert.equal(
          isActivityDataComplete(lc),
          true,
          `Expected ${skill.skill_id} / ${lc.item_id} to have complete content`,
        );
        assert.equal(
          canSubmitActivityModal(lc, { isCompleted: false, isSubmitting: false }),
          true,
          `Expected ${skill.skill_id} / ${lc.item_id} to be submittable when unread`,
        );
        assert.equal(
          canSubmitActivityModal(lc, { isCompleted: true, isSubmitting: false }),
          false,
          `Expected ${skill.skill_id} / ${lc.item_id} not to re-submit when already completed`,
        );
      }
    }
  }

  assert.ok(totalItems >= 40, `Expected at least 40 learning_content items, got ${totalItems}`);
});

test("resolveContentActivityFromSkill finds learning_content items including sectioned and post-image items", () => {
  const skills = loadAllSkills();
  const skill01 = skills.find((s) => s.skill_id === "skill_01");
  const skill05 = skills.find((s) => s.skill_id === "skill_05");

  const resolved01 = resolveContentActivityFromSkill({
    skillDetail: skill01,
    skillId: "skill_01",
    objectiveId: "obj_01_03",
    activityId: "content_01_03",
    itemType: "text",
  });
  assert.ok(resolved01);
  assert.equal(resolved01.item_id, "content_01_03");
  assert.ok(resolved01.content_after_images);
  assert.equal(detectActivityRendererType(resolved01), "learning_content");

  const resolved05 = resolveContentActivityFromSkill({
    skillDetail: skill05,
    skillId: "skill_05",
    objectiveId: "obj_05_01",
    activityId: "content_05_01",
    itemType: "text",
  });
  assert.ok(resolved05);
  assert.equal(resolved05.item_id, "content_05_01");
  assert.ok(Array.isArray(resolved05.sections) && resolved05.sections.length > 0);
  assert.equal(detectActivityRendererType(resolved05), "learning_content");
});

test("incomplete learning_content item is rejected by completeness and submission checks", () => {
  const emptyContent = { item_id: "content_empty", type: "text", title: "Empty" };
  assert.equal(detectActivityRendererType(emptyContent), "learning_content");
  assert.equal(isActivityDataComplete(emptyContent), false);
  assert.equal(canSubmitActivityModal(emptyContent), false);
});

test("all mapped PDF images exist on disk and are positioned inline within their learning content items", () => {
  const skills = loadAllSkills();
  const contentById = new Map();
  for (const skill of skills) {
    for (const obj of skill.objectives || []) {
      for (const lc of obj.learning_content || []) {
        contentById.set(lc.item_id, lc);
      }
    }
  }

  const staticRoot = path.resolve(
    __dirname,
    "../../../../New-Empathy-Project/Empathy-project New/backend",
  );

  let totalMappedImages = 0;
  for (const [itemId, groups] of Object.entries(LEARNING_CONTENT_IMAGE_MAP)) {
    const item = contentById.get(itemId);
    assert.ok(item, `Expected learning_content item ${itemId} to exist in content_skills.json`);

    const blocks = buildLearningContentBlocks(item);
    const figureBlocks = blocks.filter((b) => b.type === "figures");
    assert.equal(
      figureBlocks.length,
      groups.length,
      `Expected ${groups.length} figure block(s) for ${itemId}`,
    );
    assert.ok(
      !figureBlocks.some((b) => b.key.startsWith("fig-fallback-")),
      `Expected all images in ${itemId} to match their exact content anchor, not fallback`,
    );

    const mappedImages = getImagesForLearningContent(item);
    totalMappedImages += mappedImages.length;
    for (const img of mappedImages) {
      assert.ok(img.caption && img.caption.trim(), `Missing caption for ${img.imageId}`);
      assert.ok(img.alt && img.alt.trim(), `Missing alt text for ${img.imageId}`);
      assert.match(resolvePdfImageUrl(img.imageUrl), /\/static\/pdf_images\//);
      const relativeStaticPath = img.imageUrl.replace(/^\/+/, "");
      const fullPath = path.join(staticRoot, relativeStaticPath);
      assert.equal(
        fs.existsSync(fullPath),
        true,
        `Expected extracted PDF image to exist at ${fullPath}`,
      );
    }
  }

  assert.equal(totalMappedImages, 9, "Expected all 9 extracted SEEK Learning PDF diagrams to be mapped");
});
