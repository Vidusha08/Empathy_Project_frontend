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
    variants: {
      en: { filename: "Skill 04/skill_4_English.mp4", label: "English" },
      si: { filename: "Skill 04/skill_4_Sinhala.mp4", label: "සිංහල (Sinhala)" },
      ta: { filename: "Skill 04/skill_4_Tamil.mp4", label: "தமிழ் (Tamil)" },
    },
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

export function normalizeIntroVideoLanguage(language) {
  if (language === null || language === undefined) return "";
  const raw = String(language).trim().toLowerCase();
  if (!raw) return "";
  if (raw === "en" || raw.startsWith("en-") || raw.startsWith("en_") || raw === "english") return "en";
  if (raw === "si" || raw.startsWith("si-") || raw.startsWith("si_") || raw === "sinhala") return "si";
  if (raw === "ta" || raw.startsWith("ta-") || raw.startsWith("ta_") || raw === "tamil") return "ta";
  return raw;
}

export function getIntroductionVideoForSkill(skillId, language) {
  const normalizedId = normalizeIntroSkillId(skillId);
  if (!normalizedId) return null;

  const entry = SKILL_INTRODUCTION_VIDEOS[normalizedId];
  if (!entry || !entry.filename) return null;

  const normalizedLang = normalizeIntroVideoLanguage(language);
  const variant = normalizedLang && entry.variants ? entry.variants[normalizedLang] : null;
  const activeFilename = variant?.filename || entry.filename;

  const variants = entry.variants
    ? Object.entries(entry.variants).map(([code, item]) => ({
        code,
        label: item.label || code.toUpperCase(),
        filename: item.filename,
        src: encodeURI(`${INTRODUCTION_VIDEOS_BASE_PATH}/${item.filename}`),
      }))
    : null;

  return {
    skillId: normalizedId,
    language: variant ? normalizedLang : null,
    filename: activeFilename,
    src: encodeURI(`${INTRODUCTION_VIDEOS_BASE_PATH}/${activeFilename}`),
    title: entry.title || "Introduction Video",
    description: entry.description || "",
    ...(variants ? { variants } : {}),
  };
}
