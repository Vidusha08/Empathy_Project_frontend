// src/utils/supportData.js

export const USER_GUIDE_SECTIONS = [
  {
    id: "dashboard",
    title: "Dashboard",
    summary: "Track your overall empathy learning journey at a glance.",
    steps: [
      "View your overall completion percentage and a breakdown of completed, in-progress, and not-started skills.",
      "Review the progress bar chart across all 8 empathy skills to see where to focus next.",
      "Use the quick action cards to jump straight into Empathy Chat or browse the 8 Skills.",
    ],
  },
  {
    id: "chat",
    title: "Empathy Chat",
    summary: "Learn interactively by asking questions and practicing with EmpathyGuru.",
    steps: [
      "Type any question about the 8 empathy skills, real-life situations, or emotional tools in your own words.",
      "Follow guided explanations, reflections, videos, and interactive activities that open inside clean popups.",
      "Use the suggested questions below whenever you need ideas for what to ask next.",
    ],
  },
  {
    id: "content",
    title: "Skill Progress",
    summary: "Explore all 8 SEEK empathy skills step by step.",
    steps: [
      "Select any skill card to view its learning objectives, key concepts, reading content, videos, activities, and quizzes.",
      "Complete each objective's learning items, interactive activities, and knowledge checks to update your progress automatically.",
      "Use the Open in New Tab button on an activity popup whenever you want a full-screen workspace.",
    ],
  },
  {
    id: "history",
    title: "Chat History",
    summary: "Revisit earlier conversations and review past guidance.",
    steps: [
      "Browse your previous chat sessions to review explanations, reflections, and advice you received.",
      "Pick up where you left off without losing track of what you have already explored.",
    ],
  },
  {
    id: "settings",
    title: "Settings & Top Bar Controls",
    summary: "Personalize your learning environment to feel calm and focused.",
    steps: [
      "Choose from visual themes and ambient soundscapes in Settings, or toggle light and dark appearance.",
      "Use the top bar icons to quickly preview skills, mute or unmute ambient sound, or edit your profile.",
    ],
  },
];

export const CHAT_USAGE_TIPS = [
  "Ask in plain, everyday language — you do not need technical terms to get a clear answer.",
  "Share a real study, friendship, or workplace situation to explore how a skill applies to it.",
  "Click Copy on any suggested question below and paste it into Empathy Chat to start a guided conversation.",
  "Ask follow-up questions like \"Can you give me a simple example?\" or \"How can I practise this today?\"",
];

export const SUPPORT_SUGGESTED_QUESTIONS = [
  {
    skillId: "skill_01",
    number: 1,
    title: "Calming the Body and Mind",
    objectives: [
      {
        title: "Body Literacy",
        questions: [
          "What is body literacy, and how does it help me understand my emotions?",
          "Why do my hands get cold or my heart race before a viva or exam?",
        ],
      },
      {
        title: "Sensation Vocabulary",
        questions: [
          "What words can I use to describe what I feel in my body?",
          "What is the difference between a body sensation and an emotion?",
        ],
      },
      {
        title: "Resilient Zone",
        questions: [
          "What is the resilient zone, and does being in it mean I'm always happy?",
          "How does staying in my \"okay zone\" help me handle stress?",
        ],
      },
      {
        title: "Recognising Dysregulation",
        questions: [
          "How can I tell when I'm outside my resilient zone?",
          "What is the difference between feeling \"stuck on high\" and \"stuck on low\"?",
        ],
      },
      {
        title: "Parasympathetic Nervous System",
        questions: [
          "What does the parasympathetic nervous system do for me?",
          "Why should I practise calming my body instead of waiting until I'm stressed?",
        ],
      },
      {
        title: "Emotional Regulation Tools",
        questions: [
          "How do tracking, grounding and resourcing work?",
          "Which tool should I use if I feel overwhelmed before an exam?",
        ],
      },
    ],
  },
  {
    skillId: "skill_02",
    number: 2,
    title: "Ethical Mindfulness",
    objectives: [
      {
        title: "Defining Ethical Mindfulness",
        questions: [
          "What is ethical mindfulness in simple words?",
          "How can it help me act on my values when I'm under pressure?",
        ],
      },
      {
        title: "The Three Components",
        questions: [
          "How are heedfulness, mindfulness and awareness different from each other?",
          "Can you explain the hot sesame oil story about heedfulness?",
        ],
      },
      {
        title: "Metacognitive Awareness",
        questions: [
          "What is metacognitive awareness?",
          "How does the puppy-and-leash example help me stay focused?",
        ],
      },
      {
        title: "Value-Aligned Choices",
        questions: [
          "How can I respond well when a friend says something hurtful?",
          "What should I do when my manager criticises me in front of others?",
        ],
      },
      {
        title: "Analysing Scenarios",
        questions: [
          "Can you give me an example of how ethical mindfulness changes an outcome?",
          "What questions can I ask myself when I'm in a difficult situation?",
        ],
      },
    ],
  },
  {
    skillId: "skill_03",
    number: 3,
    title: "Emotional Awareness",
    objectives: [
      {
        title: "Define Emotional Awareness",
        questions: [
          "What is emotional awareness?",
          "Why is saying \"I'm fine\" all the time not the same as being emotionally aware?",
        ],
      },
      {
        title: "Importance of Emotional Awareness",
        questions: [
          "Why does emotional awareness matter in my studies and relationships?",
          "How can it help me react less and respond more wisely?",
        ],
      },
      {
        title: "Beneficial and Afflictive Mental States",
        questions: [
          "What is the difference between beneficial and harmful mental states?",
          "Which mental states lead towards happiness and which lead to suffering?",
        ],
      },
      {
        title: "Nature of Your Thoughts",
        questions: [
          "How can I tell if a thought is a fact or just a passing thought?",
          "What is a \"perception database\" and how does it affect how I react?",
        ],
      },
      {
        title: "Space Between Emotion and Action",
        questions: [
          "What is the \"spark to forest fire\" model?",
          "What is selective filtering, and how do I use it to put out the spark?",
        ],
      },
      {
        title: "Tools for Calmness",
        questions: [
          "Which tools can I use right after something frustrating happens?",
          "How can grounding or resourcing help me pause before I speak or act?",
        ],
      },
    ],
  },
  {
    skillId: "skill_04",
    number: 4,
    title: "Self-Compassion",
    objectives: [
      {
        title: "Define Self-Compassion",
        questions: [
          "What is self-compassion?",
          "Why is it easier to be kind to others than to myself?",
        ],
      },
      {
        title: "Thinking Traps",
        questions: [
          "What are thinking traps?",
          "How do perfectionism and the hedonic treadmill affect my well-being?",
        ],
      },
      {
        title: "Importance of Self-Compassion",
        questions: [
          "Why is self-compassion important for my well-being?",
          "How does being kind to myself help me be kinder to others?",
        ],
      },
      {
        title: "Examine Your Self-Compassion",
        questions: [
          "How can I check whether I practise self-compassion?",
          "What does the \"letter to a friend\" activity show me about my self-talk?",
        ],
      },
      {
        title: "Three Steps to Cultivate Self-Compassion",
        questions: [
          "What are the three steps to cultivate self-compassion?",
          "How do I work out what happiness really means to me?",
        ],
      },
      {
        title: "Suffering, Happiness and Thoughts",
        questions: [
          "Does my happiness depend on my situation or on my thoughts?",
          "What are the Eight Worldly Concerns?",
        ],
      },
      {
        title: "Tools for Self-Compassion",
        questions: [
          "How do I tell the difference between an aspiration and an expectation?",
          "What can I do this week to be less harsh on myself?",
        ],
      },
    ],
  },
  {
    skillId: "skill_05",
    number: 5,
    title: "Impartiality and Common Humanity",
    objectives: [
      {
        title: "Define Bias",
        questions: [
          "What is bias, and why does everyone have it?",
          "What is the difference between a stereotype and prejudice?",
        ],
      },
      {
        title: "What We Have in Common",
        questions: [
          "What do all human beings have in common?",
          "What did the \"Who Are You?\" activity show about labels and identity?",
        ],
      },
      {
        title: "Impartiality and Common Humanity",
        questions: [
          "What do impartiality and common humanity mean?",
          "Does impartiality mean I have to treat everyone exactly the same?",
        ],
      },
      {
        title: "Explicit and Implicit Bias",
        questions: [
          "What is the difference between explicit and implicit bias?",
          "How can I weaken my bias towards people in my own group?",
        ],
      },
      {
        title: "Practising Impartiality",
        questions: [
          "What steps can I follow when I notice I've already judged someone?",
          "How can I show kindness to people outside my usual social circle?",
        ],
      },
    ],
  },
  {
    skillId: "skill_06",
    number: 6,
    title: "Forgiveness and Gratitude",
    objectives: [
      {
        title: "Define Forgiveness",
        questions: [
          "What does forgiveness really mean?",
          "Does forgiving someone mean I have to forget or accept what they did?",
        ],
      },
      {
        title: "Forgiveness Strategies",
        questions: [
          "What strategies can help me forgive someone?",
          "How does understanding the causes behind someone's behaviour make forgiving easier?",
        ],
      },
      {
        title: "Thinking Traps to Forgiveness",
        questions: [
          "What thinking traps make it hard for me to forgive?",
          "How does negativity bias keep me stuck in resentment?",
        ],
      },
      {
        title: "Define Gratitude",
        questions: [
          "What is gratitude?",
          "What is the difference between gratitude as an emotion and as a trait?",
        ],
      },
      {
        title: "Strategies for Gratitude",
        questions: [
          "What are some ways to build gratitude?",
          "How can I feel grateful for things people did not do?",
        ],
      },
      {
        title: "Applying the Tools",
        questions: [
          "How do I practise Naikan step by step?",
          "How can gratitude help me let go of anger towards someone?",
        ],
      },
    ],
  },
  {
    skillId: "skill_07",
    number: 7,
    title: "Empathic Concern",
    objectives: [
      {
        title: "Empathy and Sympathy",
        questions: [
          "What is empathy, and how is it different from sympathy?",
          "What is emotional contagion?",
        ],
      },
      {
        title: "Affective and Cognitive Empathy",
        questions: [
          "What is the difference between affective and cognitive empathy?",
          "Can you give me an example of each?",
        ],
      },
      {
        title: "Thinking Traps Against Empathy",
        questions: [
          "What thinking traps get in the way of empathy?",
          "Why do I feel more for one person's suffering than for a whole group's?",
        ],
      },
      {
        title: "Empathic Concern",
        questions: [
          "What is empathic concern, and why does it matter?",
          "How is empathic concern different from empathic distress?",
        ],
      },
      {
        title: "Empathic Distress",
        questions: [
          "What is empathic distress, and how do I know if I'm experiencing it?",
          "How can self-compassion help me avoid burnout when helping others?",
        ],
      },
      {
        title: "Sympathetic Joy",
        questions: [
          "What is sympathetic joy?",
          "How can I feel happy for a friend's success instead of envious?",
        ],
      },
    ],
  },
  {
    skillId: "skill_08",
    number: 8,
    title: "Compassion",
    objectives: [
      {
        title: "Defining Compassion",
        questions: [
          "How does SEEK define compassion?",
          "Why does compassion need critical thinking and not just good intentions?",
        ],
      },
      {
        title: "Thinking Traps to Compassion",
        questions: [
          "What thinking traps stop me from being compassionate?",
          "How does feeling powerless stop me from helping?",
        ],
      },
      {
        title: "Compassion Is Not Weakness",
        questions: [
          "Is compassion a weakness?",
          "How can I set boundaries and still be compassionate?",
        ],
      },
      {
        title: "Three Components of Compassion",
        questions: [
          "What are the three components of compassion?",
          "Why do I need a sense of agency to act compassionately?",
        ],
      },
      {
        title: "Levels of Compassion",
        questions: [
          "What are wishing, aspiring and engaged compassion?",
          "Do I need to feel engaged compassion for every cause?",
        ],
      },
    ],
  },
];
