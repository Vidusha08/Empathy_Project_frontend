const INTRODUCTION_VIDEOS_BASE_PATH = "/Videos/Introduction Videos";

/**
 * Registry mapping normalized skill IDs to introduction video files
 * located under `frontend/public/Videos/Introduction Videos/`.
 * Add new entries here to enable an introduction video for another skill.
 */
export const SKILL_INTRODUCTION_VIDEOS = {
  skill_01: {
    filename: "Skill 1.mp4",
    title: "Introduction Video",
    description: "Watch this introduction before beginning the learning objectives.",
  },
  skill_02: {
    filename: "Skill 2.mp4",
    title: "Introduction Video",
    description: "Watch this introduction before beginning the learning objectives.",
  },
  skill_03: {
    filename: "Skill 3.mp4",
    title: "Introduction Video",
    description: "Watch this introduction before beginning the learning objectives.",
  },
  skill_04: {
    filename: "Skill 4.mp4",
    title: "Introduction Video",
    description: "Watch this introduction before beginning the learning objectives.",
  },
  skill_05: {
    filename: "Skill 5.mp4",
    title: "Introduction Video",
    description: "Watch this introduction before beginning the learning objectives.",
  },
  skill_06: {
    filename: "Skill 6.mp4",
    title: "Introduction Video",
    description: "Watch this introduction before beginning the learning objectives.",
  },
  skill_07: {
    filename: "Skill 7.mp4",
    title: "Introduction Video",
    description: "Watch this introduction before beginning the learning objectives.",
  },
  skill_08: {
    filename: "Skill 8.mp4",
    title: "Introduction Video",
    description: "Watch this introduction before beginning the learning objectives.",
  },
};

export function normalizeIntroSkillId(skillId) {
  if (skillId === null || skillId === undefined) return "";
  const raw = String(skillId).trim().toLowerCase();
  if (!raw) return "";
  const match = raw.match(/^(?:skill[_-]?)?(\d+)$/);
  if (match) {
    return `skill_${match[1].padStart(2, "0")}`;
  }
  return raw;
}

export function getIntroductionVideoForSkill(skillId) {
  const normalizedId = normalizeIntroSkillId(skillId);
  if (!normalizedId) return null;

  const entry = SKILL_INTRODUCTION_VIDEOS[normalizedId];
  if (!entry || !entry.filename) return null;

  return {
    skillId: normalizedId,
    filename: entry.filename,
    src: encodeURI(`${INTRODUCTION_VIDEOS_BASE_PATH}/${entry.filename}`),
    title: entry.title || "Introduction Video",
    description: entry.description || "",
  };
}
