import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { filterContentPageSkill } from "../utils/contentPageFilter.js";
import {
  detectActivityRendererType,
  getVideoContentFormat,
  isActivityDataComplete,
  playableVideoUrlOf,
} from "../utils/embeddedActivityMeta.js";
import { buildSkill2LearningSequence } from "../utils/skill2Flow.js";
import { getSkill2PostVideoRecommendations } from "../utils/skill2VideoRecommendations.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentSkillsPath = path.resolve(
  __dirname,
  "../../../../New-Empathy-Project/Empathy-project New/output/content_skills.json",
);

function loadSkill2() {
  const skills = JSON.parse(fs.readFileSync(contentSkillsPath, "utf8"));
  return skills.find((s) => s.skill_id === "skill_02");
}

test("Skill 2 learning sequence places video_02_02, Late Assignment Submission, guided reflection, and Attention Stability in exact order", () => {
  const skill2 = loadSkill2();
  const filtered = filterContentPageSkill(skill2);
  const flow = buildSkill2LearningSequence(filtered);

  assert.ok(flow.video0202);
  assert.ok(flow.lateAssignment);
  assert.ok(flow.guidedReflection);
  assert.ok(flow.attentionStability);

  const stepTypes = flow.sequence.map((s) => s.stepType);
  const videoIdx = stepTypes.indexOf("video_preview");
  const actIdx = stepTypes.indexOf("scenario_activity");
  const refIdx = stepTypes.indexOf("guided_reflection");
  const attIdx = stepTypes.indexOf("attention_stability");

  assert.ok(videoIdx > 0, "Existing learning content must precede video_02_02");
  assert.equal(actIdx, videoIdx + 1, "Late Assignment Submission must immediately follow video_02_02");
  assert.equal(refIdx, actIdx + 1, "Guided reflection must immediately follow Late Assignment Submission");
  assert.equal(attIdx, refIdx + 1, "Attention Stability must immediately follow guided reflection");

  const video0202Count = flow.sequence.filter((s) => s.item?.item_id === "video_02_02").length;
  assert.equal(video0202Count, 1);
});

test("Late Assignment Submission is a Video-Based Activity without dialogue, with exact debrief & video-based reflection", () => {
  const skill2 = loadSkill2();
  const filtered = filterContentPageSkill(skill2);
  const obj5 = filtered.objectives.find((o) => o.objective_id === "obj_02_05");
  assert.ok(obj5);

  const act = obj5.activities.find((a) => a.item_id === "activity_02_04_late_assignment");
  assert.ok(act);
  assert.equal(act.title, "Late Assignment Submission");
  assert.equal(act.display_category, "Video-Based Activity");
  assert.equal(act.requires_video, "video_02_02");
  assert.equal(detectActivityRendererType(act), "interactive_html");
  assert.equal(isActivityDataComplete(act), true);
  assert.equal(act.rendering_method, "html");
  assert.equal(act.content_path, "/activities/skill_02/activity_02_04_late_assignment.html");
  assert.equal(act.dialogue_lines, undefined);

  assert.equal(obj5.reflection?.item_id, "reflection_02_05");
  assert.equal(obj5.reflection?.display_category, "Video-Based Activity");
  assert.equal(obj5.reflection?.requires_video, "video_02_02");
  assert.equal(
    obj5.reflection?.question,
    "You are participating in a team activity and notice that you are suddenly becoming overly aggressive and competitive. How will you apply awareness here?",
  );
  assert.equal(detectActivityRendererType({ ...obj5.reflection, type: "reflection" }), "reflection_text");
});

test("getSkill2PostVideoRecommendations gates activity and reflection behind video_02_02 completion like Skill 8", () => {
  const skill2 = loadSkill2();
  const obj5 = skill2.objectives.find((o) => o.objective_id === "obj_02_05");

  const beforeVideo = getSkill2PostVideoRecommendations({
    skillId: "skill_02",
    completedItemIds: [],
    activities: obj5.activities,
    reflectionItem: obj5.reflection,
  });
  assert.deepEqual(beforeVideo, []);

  const afterVideo = getSkill2PostVideoRecommendations({
    skillId: "skill_02",
    completedItemIds: ["video_02_02"],
    activities: obj5.activities,
    reflectionItem: obj5.reflection,
  });
  assert.deepEqual(
    afterVideo.map((r) => [r.activityId, r.itemType, r.typeLabel]),
    [
      ["activity_02_04_late_assignment", "activity", "Video-Based Activity"],
      ["reflection_02_05", "reflection", "Video-Based Activity"],
    ],
  );
});

test("Pause Before You Post reel (video_02_01) gates Video-Based_Activity_02_01 drag-and-drop questions", () => {
  const skill2 = loadSkill2();
  const obj1 = skill2.objectives.find((o) => o.objective_id === "obj_02_01");
  assert.ok(obj1);

  const reel = obj1.videos.find((v) => v.item_id === "video_02_01");
  assert.equal(reel?.title, "Pause Before You Post");

  const reelAct = obj1.activities.find((a) => a.item_id === "Video-Based_Activity_02_01");
  assert.ok(reelAct);
  assert.equal(reelAct.requires_video, "video_02_01");
  assert.equal(reelAct.rendering_method, "html");
  assert.equal(reelAct.content_path, "/activities/skill_02/Video-Based_Activity_02_01.html");
  assert.equal(detectActivityRendererType(reelAct), "interactive_html");
  assert.equal(isActivityDataComplete(reelAct), true);

  const beforeReel = getSkill2PostVideoRecommendations({
    skillId: "skill_02",
    videoId: "video_02_01",
    completedItemIds: [],
    activities: obj1.activities,
  });
  assert.deepEqual(beforeReel, []);

  const afterReel = getSkill2PostVideoRecommendations({
    skillId: "skill_02",
    videoId: "video_02_01",
    completedItemIds: ["video_02_01"],
    activities: obj1.activities,
  });
  assert.deepEqual(
    afterReel.map((r) => [r.activityId, r.itemType, r.typeLabel]),
    [["Video-Based_Activity_02_01", "activity", "Video-Based Activity"]],
  );
});

test("obj_02_03 includes Catch the Wandering Mind scenario drag-and-drop activity with valid HTML config", () => {
  const skill2 = loadSkill2();
  const filtered = filterContentPageSkill(skill2);
  const obj3 = filtered.objectives.find((o) => o.objective_id === "obj_02_03");
  assert.ok(obj3);

  const act = obj3.activities.find((a) => a.item_id === "activity_02_10_catch_wandering_mind");
  assert.ok(act);
  assert.equal(act.title, "Catch the Wandering Mind");
  assert.equal(act.activity_mode, "multi_bucket_drag_drop");
  assert.equal(act.rendering_method, "html");
  assert.equal(act.content_path, "/activities/skill_02/activity_02_10_catch_wandering_mind.html");
  assert.equal(detectActivityRendererType(act), "interactive_html");
  assert.equal(isActivityDataComplete(act), true);

  const htmlPath = path.resolve(__dirname, "../../public", act.content_path.replace(/^\//, ""));
  assert.equal(fs.existsSync(htmlPath), true);
  const html = fs.readFileSync(htmlPath, "utf8");
  const match = html.match(/window\.ACTIVITY_CONFIG\s*=\s*(\{[\s\S]*?\});/);
  assert.ok(match, "Expected ACTIVITY_CONFIG in HTML file");
  const config = JSON.parse(match[1]);
  assert.equal(config.item_id, "activity_02_10_catch_wandering_mind");
  assert.equal(config.objective_id, "obj_02_03");
  assert.deepEqual(config.buckets, [
    "Attention Drift",
    "Metacognitive Awareness",
    "Intentional Redirection",
  ]);
  assert.equal(config.items.length, 9);
  for (const item of config.items) {
    assert.ok(config.buckets.includes(item.correct_bucket), `Invalid bucket for ${item.id}`);
    assert.ok(item.feedback && item.feedback.length > 0, `Missing feedback for ${item.id}`);
  }
});

test("Skill 02 video_02_01 (HTML) and video_02_02 (MP4) preserve type video and resolve format-aware rendering", () => {
  const skill2 = loadSkill2();
  const filtered = filterContentPageSkill(skill2);
  const obj1 = filtered.objectives.find((o) => o.objective_id === "obj_02_01");
  const obj5 = filtered.objectives.find((o) => o.objective_id === "obj_02_05");

  const htmlVideo = obj1?.videos?.find((v) => v.item_id === "video_02_01");
  assert.ok(htmlVideo);
  assert.equal(htmlVideo.type, "video");
  assert.equal(htmlVideo.url, "/Lumi/skill_02/video_02_01_pause_before_you_post.html");
  assert.equal(playableVideoUrlOf(htmlVideo), "/Lumi/skill_02/video_02_01_pause_before_you_post.html");
  assert.equal(detectActivityRendererType(htmlVideo), "video");
  assert.equal(getVideoContentFormat(htmlVideo), "html");
  assert.equal(isActivityDataComplete(htmlVideo), true);

  const htmlFilePath = path.resolve(__dirname, "../../public", htmlVideo.url.replace(/^\//, ""));
  assert.equal(fs.existsSync(htmlFilePath), true);

  const mp4Video = obj5?.videos?.find((v) => v.item_id === "video_02_02");
  assert.ok(mp4Video);
  assert.equal(mp4Video.type, "video");
  assert.equal(playableVideoUrlOf(mp4Video), "/Videos/video_02_02.mp4");
  assert.equal(detectActivityRendererType(mp4Video), "video");
  assert.equal(getVideoContentFormat(mp4Video), "mp4");
  assert.equal(isActivityDataComplete(mp4Video), true);

  assert.equal(getVideoContentFormat({ url: "/Videos/custom", content_format: "html" }), "html");
  assert.equal(getVideoContentFormat({ url: "/Lumi/custom", rendering_method: "html" }), "html");
  assert.equal(getVideoContentFormat({ url: "/custom/asset", content_format: "mp4" }), "mp4");
  assert.equal(getVideoContentFormat({ url: "Lumi/relative/no-leading-slash.html" }), "");
});

