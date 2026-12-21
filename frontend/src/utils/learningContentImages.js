import { resolveEntityId as idOf } from "./embeddedActivityMeta.js";

const PDF_IMAGE_CATALOG = {
  seek_p04_resilient_zone_normal: {
    imageId: "seek_p04_resilient_zone_normal",
    imageUrl: "/static/pdf_images/seek_p04_resilient_zone_normal.png",
    caption: "Resilient Zone (State of Equilibrium) — Normal Rhythm Wave Depiction",
    alt: "Diagram showing the Resilient Zone and the normal rhythm wave of the nervous system.",
    width: 537,
    height: 251,
  },
  seek_p04_trigger_event: {
    imageId: "seek_p04_trigger_event",
    imageUrl: "/static/pdf_images/seek_p04_trigger_event.png",
    caption: "Traumatic or Stressful Trigger Event Bumping Out of the Resilient Zone",
    alt: "Diagram showing how a stressful or traumatic trigger event bumps the nervous system out of the Resilient Zone.",
    width: 588,
    height: 240,
  },
  seek_p04_dysregulation_zones: {
    imageId: "seek_p04_dysregulation_zones",
    imageUrl: "/static/pdf_images/seek_p04_dysregulation_zones.png",
    caption: "Bumped Out of the Resilient Zone — High Zone and Low Zone Dysregulation",
    alt: "Diagram showing the nervous system bumped out into the High Zone and Low Zone.",
    width: 532,
    height: 218,
  },
  seek_p05_nervous_system_rhythm: {
    imageId: "seek_p05_nervous_system_rhythm",
    imageUrl: "/static/pdf_images/seek_p05_nervous_system_rhythm.jpeg",
    caption: "Natural Rhythm of the Nervous System & Parasympathetic Regulation",
    alt: "Diagram showing the natural rhythm of the nervous system and how a trigger causes dysregulation.",
    width: 962,
    height: 470,
  },
  seek_p06_four_baskets: {
    imageId: "seek_p06_four_baskets",
    imageUrl: "/static/pdf_images/seek_p06_four_baskets.jpeg",
    caption: "Four Baskets of Self-Regulation Practices (Right Now, Before an Event, Every Day, After a Hard Day)",
    alt: "Chart of the four baskets of self-regulation practices: Right now, Before an event, Every day, and After a hard day.",
    width: 397,
    height: 501,
  },
  seek_p16_metacognitive_awareness: {
    imageId: "seek_p16_metacognitive_awareness",
    imageUrl: "/static/pdf_images/seek_p16_metacognitive_awareness.jpeg",
    caption: "Ethical Mindfulness & Metacognitive Awareness (Mind-as-a-Puppy Metaphor)",
    alt: "Illustration of the mind-as-a-puppy metaphor for attention stability and metacognitive awareness.",
    width: 687,
    height: 391,
  },
  seek_p22_spark_to_forest_fire: {
    imageId: "seek_p22_spark_to_forest_fire",
    imageUrl: "/static/pdf_images/seek_p22_spark_to_forest_fire.jpeg",
    caption: "Spark to Forest Fire — Chain Reaction of Emotions (Ekman Atlas of Emotions Model)",
    alt: "Diagram showing the Spark to Forest Fire emotional chain reaction model and selective filtering.",
    width: 838,
    height: 412,
  },
  seek_p29_thinking_traps_illusion_a: {
    imageId: "seek_p29_thinking_traps_illusion_a",
    imageUrl: "/static/pdf_images/seek_p29_thinking_traps_illusion_a.png",
    caption: "Thinking Traps — Optical Illusion Part 1 (Distorted Perception)",
    alt: "First part of the Müller-Lyer optical illusion illustrating how thinking traps distort perception.",
    width: 283,
    height: 99,
  },
  seek_p29_thinking_traps_illusion_b: {
    imageId: "seek_p29_thinking_traps_illusion_b",
    imageUrl: "/static/pdf_images/seek_p29_thinking_traps_illusion_b.png",
    caption: "Thinking Traps — Optical Illusion Part 2 (Seeing Reality Clearly)",
    alt: "Second part of the Müller-Lyer optical illusion showing that the two lines are actually equal in length.",
    width: 283,
    height: 175,
  },
};

// Maps each learning_content item_id to positioned PDF figures.
// `afterMatch` places the figure group immediately after the paragraph containing that substring;
// `placement: "between_content"` places figures between `content` and `content_after_images`.
export const LEARNING_CONTENT_IMAGE_MAP = {
  content_01_03: [
    {
      placement: "between_content",
      images: [
        PDF_IMAGE_CATALOG.seek_p04_resilient_zone_normal,
        PDF_IMAGE_CATALOG.seek_p04_trigger_event,
      ],
    },
  ],
  content_01_04: [
    {
      afterMatch: "without our conscious awareness",
      images: [PDF_IMAGE_CATALOG.seek_p05_nervous_system_rhythm],
    },
    {
      afterMatch: 'Hypo-arousal ("stuck on low")',
      images: [PDF_IMAGE_CATALOG.seek_p04_dysregulation_zones],
    },
  ],
  content_01_06: [
    {
      afterMatch: "after a difficult experience.",
      images: [PDF_IMAGE_CATALOG.seek_p06_four_baskets],
    },
  ],
  content_02_03_attention_stability: [
    {
      afterMatch: "gently calls it back to the ball.",
      images: [PDF_IMAGE_CATALOG.seek_p16_metacognitive_awareness],
    },
  ],
  content_03_05: [
    {
      afterMatch: "where we can interrupt an unhelpful reaction.",
      images: [PDF_IMAGE_CATALOG.seek_p22_spark_to_forest_fire],
    },
  ],
  content_04_02: [
    {
      afterMatch: "Müller-Lyer optical illusion",
      images: [
        PDF_IMAGE_CATALOG.seek_p29_thinking_traps_illusion_a,
        PDF_IMAGE_CATALOG.seek_p29_thinking_traps_illusion_b,
      ],
    },
  ],
};

export function resolvePdfImageUrl(imageUrl, baseUrlOverride) {
  if (!imageUrl || typeof imageUrl !== "string") return "";
  const trimmed = imageUrl.trim();
  if (!trimmed) return "";
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  const envBase =
    typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL
      ? import.meta.env.VITE_API_BASE_URL
      : "";
  const baseUrl = (baseUrlOverride || envBase || "http://localhost:5000").replace(/\/$/, "");
  return trimmed.startsWith("/") ? `${baseUrl}${trimmed}` : `${baseUrl}/${trimmed}`;
}

export function getImagesForLearningContent(activity) {
  const itemId = idOf(activity);
  const groups = LEARNING_CONTENT_IMAGE_MAP[itemId] || [];
  return groups.flatMap((group) => group.images);
}

/**
 * Builds ordered content blocks (paragraphs + positioned figure groups) for a learning content item.
 * Keeps existing curriculum text unmodified and inserts PDF figures at their matching positions.
 */
export function buildLearningContentBlocks(activity) {
  if (!activity || typeof activity !== "object") return [];
  const itemId = idOf(activity);
  const groups = LEARNING_CONTENT_IMAGE_MAP[itemId] || [];

  const mainText = activity.content || activity.description || activity.summary || "";
  const afterText = activity.content_after_images || "";
  const paragraphs = mainText
    ? mainText.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
    : [];
  const afterParagraphs = afterText
    ? afterText.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
    : [];

  const blocks = [];
  const placedGroups = new Set();

  paragraphs.forEach((paragraph, pIdx) => {
    blocks.push({ type: "paragraph", key: `p-${pIdx}`, text: paragraph });
    groups.forEach((group, gIdx) => {
      if (placedGroups.has(gIdx)) return;
      if (group.afterMatch && paragraph.toLowerCase().includes(group.afterMatch.toLowerCase())) {
        blocks.push({ type: "figures", key: `fig-${gIdx}`, images: group.images });
        placedGroups.add(gIdx);
      }
    });
  });

  // Insert groups meant to sit between `content` and `content_after_images`
  groups.forEach((group, gIdx) => {
    if (!placedGroups.has(gIdx) && group.placement === "between_content") {
      blocks.push({ type: "figures", key: `fig-${gIdx}`, images: group.images });
      placedGroups.add(gIdx);
    }
  });

  afterParagraphs.forEach((paragraph, pIdx) => {
    blocks.push({ type: "paragraph", key: `after-p-${pIdx}`, text: paragraph });
  });

  // Fallback: if any mapped group's anchor wasn't matched, append it cleanly
  groups.forEach((group, gIdx) => {
    if (!placedGroups.has(gIdx)) {
      blocks.push({ type: "figures", key: `fig-fallback-${gIdx}`, images: group.images });
      placedGroups.add(gIdx);
    }
  });

  return blocks;
}
