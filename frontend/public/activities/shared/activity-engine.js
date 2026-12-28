(function () {
  "use strict";

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function notifyComplete(config, evidence) {
    var itemId = config.item_id || config.activity_id || config.id || "";
    var payload = Object.assign({ completed: true, source: "html_activity", item_id: itemId }, evidence || {});
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: "SKILL8_ACTIVITY_COMPLETE",
          itemId: itemId,
          completionEvidencePayload: payload,
        },
        "*"
      );
    }
  }

  function normalizeConfig(raw) {
    var cfg = Object.assign({}, raw);
    var mode = cfg.activity_mode || cfg.type || "activity";

    if (cfg.lumi_src) {
      cfg._renderer = "interactive_lumi_embed";
      return cfg;
    }

    if (mode === "body_map_sensation") {
      cfg._renderer = "body_map_sensation";
      return cfg;
    }
    if (mode === "sensation_drag_drop") {
      cfg._renderer = "sensation_drag_drop";
      cfg.categories = Array.isArray(cfg.categories) && cfg.categories.length ? cfg.categories : ["Pleasant", "Neutral", "Unpleasant"];
      return cfg;
    }
    if (mode === "scenario_classification" && Array.isArray(cfg.levels) && Array.isArray(cfg.scenarios)) {
      cfg._renderer = "multi_bucket_drag_drop";
      cfg.buckets = cfg.levels.map(function (lv, i) {
        return {
          id: lv.level_id || lv.id || "level_" + i,
          label: lv.label || lv.title || lv.level_id || "",
          description: lv.description || "",
        };
      });
      cfg.items = cfg.scenarios.map(function (sc, i) {
        var prefix = sc.context ? "[" + sc.context + "] " : "";
        return {
          id: sc.scenario_id || sc.id || "scenario_" + i,
          text: prefix + (sc.text || sc.scenario || ""),
          correct_bucket: sc.correct_level || sc.correct_bucket,
          feedback: sc.feedback || "",
        };
      });
      return cfg;
    }
    if (mode === "multi_bucket_drag_drop" || mode === "categorize_drag_drop") {
      cfg._renderer = "multi_bucket_drag_drop";
      if (!Array.isArray(cfg.buckets) && Array.isArray(cfg.categories)) {
        cfg.buckets = cfg.categories.map(function (c) {
          if (typeof c === "string") return c;
          return {
            id: c.id || c.category_id || c.category_name,
            label: c.label || c.title || c.category_name || c.id || c.category_id,
            description: c.description || "",
          };
        });
      }
      if (!Array.isArray(cfg.items) && Array.isArray(cfg.draggable_items)) {
        cfg.items = cfg.draggable_items.map(function (it, i) {
          return {
            id: it.id || it.item_id || "item_" + i,
            text: it.text || it.label || "",
            correct_bucket: it.correct_bucket || it.correct_category,
            feedback: it.feedback || "",
          };
        });
      }
      return cfg;
    }
    if (mode === "matching" || mode === "matching_pairs") {
      cfg._renderer = "matching_pairs";
      return cfg;
    }
    if (mode === "scenario_choice" || mode === "scenario_based_multiple_choice") {
      cfg._renderer = "scenario_choice";
      return cfg;
    }
    if (mode === "multiple_choice" || mode === "concept_identification_multiple_choice") {
      cfg._renderer = "multiple_choice";
      return cfg;
    }
    if (mode === "sequence_ordering" || (Array.isArray(cfg.stages) && Array.isArray(cfg.correct_order))) {
      cfg._renderer = "sequence_ordering";
      if (!Array.isArray(cfg.stages) && Array.isArray(cfg.ordering_items)) {
        var sorted = cfg.ordering_items.slice().sort(function (a, b) {
          return (a.correct_order || 0) - (b.correct_order || 0);
        });
        cfg.correct_order = sorted.map(function (it, idx) {
          return it.item_id || it.id || "step_" + idx;
        });
        var mapped = cfg.ordering_items.map(function (it, idx) {
          return {
            id: it.item_id || it.id || "step_" + idx,
            text: it.text || it.label || it.title || "",
            correct_order: it.correct_order,
          };
        });
        // Ensure initial list is not already in the solved order
        var isSolved = mapped.every(function (it, idx) { return it.id === cfg.correct_order[idx]; });
        if (isSolved && mapped.length > 1) {
          var evens = mapped.filter(function (_, idx) { return idx % 2 === 1; });
          var odds = mapped.filter(function (_, idx) { return idx % 2 === 0; });
          mapped = evens.concat(odds);
        }
        cfg.stages = mapped;
      }
      return cfg;
    }
    if (mode === "interactive_dialogue") {
      cfg._renderer = "interactive_dialogue";
      return cfg;
    }
    if (mode === "guided_practice_steps" || mode === "grounding") {
      cfg._renderer = "guided_practice_steps";
      if (!Array.isArray(cfg.steps) && Array.isArray(cfg.instructions)) {
        cfg.steps = cfg.instructions;
        cfg.instructions = "Follow each grounding step below at your own pace.";
      }
      return cfg;
    }
    if (mode === "structured_prompts") {
      cfg._renderer = "structured_prompts";
      return cfg;
    }

    // Normalize generic "activity" mode by inspecting data shape
    if (Array.isArray(cfg.buckets) && Array.isArray(cfg.items)) {
      cfg._renderer = "multi_bucket_drag_drop";
      return cfg;
    }
    if (Array.isArray(cfg.options) && Array.isArray(cfg.statements) && cfg.statements.some(function (s) { return s.correct_answer || s.correct_type; })) {
      cfg._renderer = "multi_bucket_drag_drop";
      cfg.buckets = cfg.options;
      cfg.items = cfg.statements.map(function (s, i) {
        return {
          id: s.id || "stmt_" + i,
          text: s.text,
          correct_bucket: s.correct_answer || s.correct_type,
          feedback: s.explanation || "",
        };
      });
      return cfg;
    }
    if (Array.isArray(cfg.components) && Array.isArray(cfg.statements) && cfg.statements.some(function (s) { return s.correct_component; })) {
      cfg._renderer = "multi_bucket_drag_drop";
      cfg.buckets = cfg.components;
      cfg.items = cfg.statements.map(function (s, i) {
        return {
          id: s.id || "stmt_" + i,
          text: s.text,
          correct_bucket: s.correct_component,
          feedback: s.explanation || "",
        };
      });
      return cfg;
    }
    if (Array.isArray(cfg.statements) && cfg.statements.some(function (s) { return s.correct_meaning || s.correct_purpose; })) {
      cfg._renderer = "matching_pairs";
      cfg.pairs = cfg.statements.map(function (s, i) {
        return {
          pair_id: s.id || "pair_" + i,
          term: s.term || s.text,
          correct_meaning: s.correct_meaning || s.correct_purpose,
        };
      });
      return cfg;
    }
    if (Array.isArray(cfg.pairs)) {
      cfg._renderer = "matching_pairs";
      return cfg;
    }
    if (Array.isArray(cfg.roles_example) || cfg.example_total_people) {
      cfg._renderer = "interdependence_meal";
      return cfg;
    }
    if (cfg.important_note && Array.isArray(cfg.questions) && Array.isArray(cfg.steps)) {
      cfg._renderer = "naikan_practice";
      return cfg;
    }
    if (Array.isArray(cfg.strategies)) {
      cfg._renderer = "strategy_selection";
      return cfg;
    }
    if (Array.isArray(cfg.questions) || (cfg.question && Array.isArray(cfg.options))) {
      cfg._renderer = "multiple_choice";
      return cfg;
    }
    if (Array.isArray(cfg.steps)) {
      cfg._renderer = "guided_practice_steps";
      return cfg;
    }
    if (Array.isArray(cfg.prompts)) {
      cfg._renderer = "structured_prompts";
      return cfg;
    }

    cfg._renderer = "guided_practice_steps";
    return cfg;
  }

  function renderHeader(cfg) {
    var header = el("header", "act-header");
    var meta = el("div", "act-meta-row");
    var subtypeText = cfg.activity_subtype || cfg.practice_subtype || "";
    var badgeText = cfg.display_category
      ? (subtypeText && cfg.display_category === "Personal Practice" ? "Personal Practice · " + subtypeText : cfg.display_category)
      : (cfg.category === "grounding_practice" || cfg.category === "grounding" ? "Grounding Practice" : "Activity");
    meta.appendChild(el("span", "act-badge", badgeText));
    if (cfg.duration) {
      meta.appendChild(el("span", "act-duration", cfg.duration));
    }
    header.appendChild(meta);
    if (cfg.group_title) {
      header.appendChild(el("div", "act-group-subtitle", cfg.group_title + (cfg.group_subtitle ? " — " + cfg.group_subtitle : "")));
    }
    header.appendChild(el("h1", "act-title", cfg.title || "Activity"));
    var instrText = typeof cfg.instructions === "string" ? cfg.instructions : (cfg.description || "");
    if (instrText) {
      header.appendChild(el("p", "act-instructions", instrText));
    }
    return header;
  }

  function renderBucketDragDrop(body, cfg) {
    var buckets = cfg.buckets || [];
    var items = (cfg.items || []).map(function (it, idx) {
      return Object.assign({ id: it.id || "item_" + idx }, it);
    });
    var placements = {};
    var selectedId = null;
    var reflectionVal = "";
    var submitted = false;
    var reflectionSource = cfg.reflection || cfg.reflection_question;
    var hasReflection = Boolean(reflectionSource && (typeof reflectionSource === "string" || reflectionSource.question));
    var reflectionRequired = Boolean(reflectionSource && typeof reflectionSource === "object" && reflectionSource.required);
    var bucketLabelByKey = {};
    buckets.forEach(function (b) {
      var bName = typeof b === "string" ? b : (b.label || b.title || b.category_name || b.id || b.category_id);
      var bKey = typeof b === "string" ? b : (b.id || b.category_id || b.label || b.title);
      bucketLabelByKey[bKey] = bName;
    });

    var container = el("div");
    body.appendChild(container);

    function canCheck() {
      return Object.keys(placements).length === items.length && !submitted && (!reflectionRequired || reflectionVal.trim().length > 0);
    }

    function draw() {
      container.innerHTML = "";

      var pool = el("div", "act-pool");
      pool.appendChild(el("div", "act-pool-title", "Items to sort (click or drag into a category below)"));
      var unplaced = items.filter(function (it) { return !placements[it.id]; });
      if (unplaced.length === 0) {
        pool.appendChild(el("span", "act-bucket-empty", "All items placed. Click 'Check Answers' below."));
      } else {
        unplaced.forEach(function (it) {
          var chip = el("button", "act-chip" + (selectedId === it.id ? " is-selected" : ""), it.text || it.label || it.term);
          chip.type = "button";
          chip.draggable = !submitted;
          chip.addEventListener("dragstart", function (e) {
            e.dataTransfer.setData("text/plain", it.id);
            selectedId = it.id;
          });
          chip.addEventListener("click", function () {
            if (submitted) return;
            selectedId = selectedId === it.id ? null : it.id;
            draw();
          });
          pool.appendChild(chip);
        });
      }
      container.appendChild(pool);

      var bucketsGrid = el("div", "act-buckets");
      buckets.forEach(function (b) {
        var bName = typeof b === "string" ? b : (b.label || b.title || b.id);
        var bKey = typeof b === "string" ? b : (b.id || b.label || b.title);
        var box = el("div", "act-bucket" + (selectedId && !submitted ? " is-drop-ready" : ""));
        box.appendChild(el("div", "act-bucket-header", bName));
        if (typeof b === "object" && b && b.description) {
          box.appendChild(el("div", "act-item-feedback", b.description));
        }

        box.addEventListener("dragover", function (e) { e.preventDefault(); });
        box.addEventListener("drop", function (e) {
          e.preventDefault();
          if (submitted) return;
          var id = e.dataTransfer.getData("text/plain") || selectedId;
          if (id) {
            placements[id] = bKey;
            selectedId = null;
            draw();
          }
        });
        box.addEventListener("click", function () {
          if (submitted || !selectedId) return;
          placements[selectedId] = bKey;
          selectedId = null;
          draw();
        });

        var assigned = items.filter(function (it) { return placements[it.id] === bKey; });
        if (assigned.length === 0) {
          box.appendChild(el("div", "act-bucket-empty", "Drop or click here to place"));
        } else {
          assigned.forEach(function (it) {
            var isCorrect = it.correct_bucket === bKey;
            var cls = "act-placed-item" + (submitted ? (isCorrect ? " is-correct" : " is-incorrect") : "");
            var row = el("div", cls);
            var top = el("div", "act-placed-top");
            top.appendChild(el("span", "", it.text || it.label));
            if (!submitted) {
              var rm = el("button", "act-remove-btn", "Remove");
              rm.type = "button";
              rm.addEventListener("click", function (e) {
                e.stopPropagation();
                delete placements[it.id];
                draw();
              });
              top.appendChild(rm);
            }
            row.appendChild(top);
            if (submitted) {
              var targetLabel = bucketLabelByKey[it.correct_bucket] || it.correct_bucket;
              var fbText = (isCorrect ? "Correct" : "Belongs to \"" + targetLabel + "\"") + (it.feedback ? " — " + it.feedback : "");
              row.appendChild(el("div", "act-item-feedback", fbText));
            }
            box.appendChild(row);
          });
        }
        bucketsGrid.appendChild(box);
      });
      container.appendChild(bucketsGrid);

      var checkBtn = el("button", "act-btn act-btn--primary", "Check Answers");
      checkBtn.type = "button";
      checkBtn.disabled = !canCheck();

      if (hasReflection) {
        var refPrompt = typeof reflectionSource === "string" ? reflectionSource : reflectionSource.question;
        var pg = el("div", "act-prompt-group");
        pg.appendChild(el("label", "act-prompt-label", refPrompt + (reflectionRequired ? " *" : "")));
        var ta = el("textarea", "act-textarea");
        ta.value = reflectionVal;
        ta.disabled = submitted;
        ta.placeholder = reflectionRequired ? "Write your reflection (required)..." : "Write your reflection (optional)...";
        ta.addEventListener("input", function (e) {
          reflectionVal = e.target.value;
          checkBtn.disabled = !canCheck();
        });
        pg.appendChild(ta);
        container.appendChild(pg);
      }

      if (cfg.important_note) {
        var note = el("div", "act-callout act-callout--warn");
        note.appendChild(el("div", "act-callout-label", "Important Note"));
        note.appendChild(document.createTextNode(cfg.important_note));
        container.appendChild(note);
      }
      var actions = el("div", "act-actions");
      checkBtn.addEventListener("click", function () {
        submitted = true;
        var correctCount = items.filter(function (it) { return placements[it.id] === it.correct_bucket; }).length;
        if (correctCount === items.length) {
          var ev = { placements: placements, score: correctCount, total: items.length };
          if (hasReflection) ev.reflection = reflectionVal;
          notifyComplete(cfg, ev);
        }
        draw();
      });

      var resetBtn = el("button", "act-btn act-btn--secondary", "Reset");
      resetBtn.type = "button";
      resetBtn.addEventListener("click", function () {
        placements = {};
        selectedId = null;
        reflectionVal = "";
        submitted = false;
        draw();
      });

      actions.appendChild(checkBtn);
      actions.appendChild(resetBtn);
      container.appendChild(actions);

      if (submitted) {
        var correctCount = items.filter(function (it) { return placements[it.id] === it.correct_bucket; }).length;
        var allOk = correctCount === items.length;
        var msg = allOk
          ? (cfg.completion_message || (cfg.feedback && cfg.feedback.correct) || ("Great work! You sorted all " + items.length + " items correctly."))
          : ((cfg.feedback && cfg.feedback.incorrect) ? (cfg.feedback.incorrect + " (" + correctCount + " of " + items.length + " correct)") : ("You got " + correctCount + " of " + items.length + " correct. Review the feedback and click Reset to try again."));
        container.appendChild(el("div", "act-summary " + (allOk ? "act-summary--ok" : "act-summary--err"), msg));
      }
    }

    draw();
  }

  function renderSensationDragDrop(body, cfg) {
    var sensations = cfg.sensations || [];
    var categories = cfg.categories || ["Pleasant", "Neutral", "Unpleasant"];
    var placements = {};
    var selected = null;
    var reflectionVal = "";
    var submitted = false;

    var container = el("div");
    body.appendChild(container);

    function draw() {
      container.innerHTML = "";
      var pool = el("div", "act-pool");
      pool.appendChild(el("div", "act-pool-title", "Sensations (click or drag into a category)"));
      var unplaced = sensations.filter(function (s) { return !placements[s]; });
      if (!unplaced.length) {
        pool.appendChild(el("span", "act-bucket-empty", "All sensations categorized."));
      } else {
        unplaced.forEach(function (s) {
          var chip = el("button", "act-chip" + (selected === s ? " is-selected" : ""), s);
          chip.type = "button";
          chip.draggable = !submitted;
          chip.addEventListener("dragstart", function (e) {
            e.dataTransfer.setData("text/plain", s);
            selected = s;
          });
          chip.addEventListener("click", function () {
            if (submitted) return;
            selected = selected === s ? null : s;
            draw();
          });
          pool.appendChild(chip);
        });
      }
      container.appendChild(pool);

      var grid = el("div", "act-buckets");
      categories.forEach(function (cat) {
        var box = el("div", "act-bucket" + (selected && !submitted ? " is-drop-ready" : ""));
        box.appendChild(el("div", "act-bucket-header", cat));
        box.addEventListener("dragover", function (e) { e.preventDefault(); });
        box.addEventListener("drop", function (e) {
          e.preventDefault();
          if (submitted) return;
          var s = e.dataTransfer.getData("text/plain") || selected;
          if (s) {
            placements[s] = cat;
            selected = null;
            draw();
          }
        });
        box.addEventListener("click", function () {
          if (submitted || !selected) return;
          placements[selected] = cat;
          selected = null;
          draw();
        });

        var assigned = sensations.filter(function (s) { return placements[s] === cat; });
        if (!assigned.length) {
          box.appendChild(el("div", "act-bucket-empty", "Drop or click here"));
        } else {
          assigned.forEach(function (s) {
            var row = el("div", "act-placed-item");
            var top = el("div", "act-placed-top");
            top.appendChild(el("span", "", s));
            if (!submitted) {
              var rm = el("button", "act-remove-btn", "Remove");
              rm.type = "button";
              rm.addEventListener("click", function (e) {
                e.stopPropagation();
                delete placements[s];
                draw();
              });
              top.appendChild(rm);
            }
            row.appendChild(top);
            box.appendChild(row);
          });
        }
        grid.appendChild(box);
      });
      container.appendChild(grid);

      if (cfg.reflection) {
        var pg = el("div", "act-prompt-group");
        pg.appendChild(el("label", "act-prompt-label", cfg.reflection));
        var ta = el("textarea", "act-textarea");
        ta.value = reflectionVal;
        ta.placeholder = "Write your reflection (optional)...";
        ta.disabled = submitted;
        ta.addEventListener("input", function (e) { reflectionVal = e.target.value; });
        pg.appendChild(ta);
        container.appendChild(pg);
      }

      if (cfg.important_note) {
        var note = el("div", "act-callout act-callout--warn");
        note.appendChild(el("div", "act-callout-label", "Important Note"));
        note.appendChild(document.createTextNode(cfg.important_note));
        container.appendChild(note);
      }
      var actions = el("div", "act-actions");
      var doneBtn = el("button", "act-btn act-btn--primary", submitted ? "Completed" : "Complete Activity");
      doneBtn.type = "button";
      doneBtn.disabled = Object.keys(placements).length !== sensations.length || submitted;
      doneBtn.addEventListener("click", function () {
        submitted = true;
        notifyComplete(cfg, { placements: placements, reflection: reflectionVal });
        draw();
      });
      actions.appendChild(doneBtn);
      container.appendChild(actions);

      if (submitted) {
        container.appendChild(el("div", "act-summary act-summary--ok", "Activity completed! Your sensation awareness responses have been recorded."));
      }
    }
    draw();
  }

  var DEFAULT_BODY_MAP_FEEDBACK = {
    heading: "Great job noticing your body's signals!",
    paragraphs: [
      "Before an important event like your viva voce, your body may respond to nervousness or anticipation in different ways.",
      "You may notice changes in your heart rate, breathing, muscle tension, stomach, or hands. Recognizing these physical sensations is an important first step towards understanding your body's responses."
    ],
    takeaway: "Remember: Everyone experiences these sensations differently. Take a moment to notice what your body is telling you."
  };

  function computeBodyMapProgress(partCount, sensationCount, submitted) {
    var stepsDone = (partCount > 0 ? 1 : 0) + (sensationCount > 0 ? 1 : 0);
    if (submitted) {
      return {
        percent: 100,
        stepsDone: 2,
        totalSteps: 2,
        readyToSubmit: true,
        statusText: "Completed",
        labelText: "2 of 2 steps completed",
      };
    }
    if (stepsDone === 0) {
      return {
        percent: 0,
        stepsDone: 0,
        totalSteps: 2,
        readyToSubmit: false,
        statusText: "Select at least one body part and one physical sensation",
        labelText: "0 of 2 steps selected",
      };
    }
    if (stepsDone === 1) {
      return {
        percent: 50,
        stepsDone: 1,
        totalSteps: 2,
        readyToSubmit: false,
        statusText: partCount > 0
          ? "Now select at least one physical sensation"
          : "Now select at least one body part",
        labelText: "1 of 2 steps selected",
      };
    }
    return {
      percent: 90,
      stepsDone: 2,
      totalSteps: 2,
      readyToSubmit: true,
      statusText: "Ready to submit (" + partCount + " body part" + (partCount === 1 ? "" : "s") + ", " + sensationCount + " sensation" + (sensationCount === 1 ? "" : "s") + ")",
      labelText: "2 of 2 steps selected",
    };
  }

  function renderBodyMapFeedback(container, feedbackCfg) {
    var summary = el("div", "act-summary act-summary--ok");
    summary.setAttribute("role", "status");
    if (typeof feedbackCfg === "string") {
      summary.textContent = feedbackCfg;
      container.appendChild(summary);
      return;
    }
    var fb = feedbackCfg && typeof feedbackCfg === "object" ? feedbackCfg : DEFAULT_BODY_MAP_FEEDBACK;
    if (fb.heading) {
      summary.appendChild(el("p", "act-summary-title", fb.heading));
    }
    if (Array.isArray(fb.paragraphs)) {
      fb.paragraphs.forEach(function (text) {
        if (text) summary.appendChild(el("p", "act-summary-text", text));
      });
    }
    if (fb.takeaway) {
      summary.appendChild(el("p", "act-summary-takeaway", fb.takeaway));
    }
    container.appendChild(summary);
  }

  function renderBodyMapSensation(body, cfg) {
    var parts = cfg.body_parts || [];
    var sensations = cfg.sensations || [];
    var selectedParts = {};
    var selectedSensations = {};
    var submitted = false;

    if (cfg.scenario) {
      var sc = el("div", "act-callout");
      sc.appendChild(el("div", "act-callout-label", "Scenario"));
      sc.appendChild(document.createTextNode(cfg.scenario));
      body.appendChild(sc);
    }

    var container = el("div");
    body.appendChild(container);

    function draw() {
      container.innerHTML = "";
      var partCount = Object.keys(selectedParts).length;
      var sensationCount = Object.keys(selectedSensations).length;
      var progress = computeBodyMapProgress(partCount, sensationCount, submitted);

      var progressBox = el("div", "act-progress");
      var progressHeader = el("div", "act-progress-header");
      progressHeader.appendChild(el("span", "", progress.labelText));
      progressHeader.appendChild(el("span", "act-progress-status", progress.statusText));
      progressBox.appendChild(progressHeader);
      var track = el("div", "act-progress-track");
      track.setAttribute("role", "progressbar");
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", "100");
      track.setAttribute("aria-valuenow", String(progress.percent));
      var fill = el("div", "act-progress-fill");
      fill.style.width = progress.percent + "%";
      track.appendChild(fill);
      progressBox.appendChild(track);
      container.appendChild(progressBox);

      var pPool = el("div", "act-pool");
      var pHeader = el("div", "act-pool-header");
      pHeader.appendChild(el("div", "act-pool-title", "1. Select Body Parts (choose all that apply)"));
      pHeader.appendChild(el("span", "act-pool-count", partCount + " selected"));
      pPool.appendChild(pHeader);
      parts.forEach(function (p) {
        var isSelected = Boolean(selectedParts[p]);
        var chip = el("button", "act-chip" + (isSelected ? " is-selected" : ""), p);
        chip.type = "button";
        chip.disabled = submitted;
        chip.setAttribute("aria-pressed", isSelected ? "true" : "false");
        chip.addEventListener("click", function () {
          selectedParts[p] = !selectedParts[p];
          if (!selectedParts[p]) delete selectedParts[p];
          draw();
        });
        pPool.appendChild(chip);
      });
      container.appendChild(pPool);

      var sPool = el("div", "act-pool");
      var sHeader = el("div", "act-pool-header");
      sHeader.appendChild(el("div", "act-pool-title", "2. Select Physical Sensations (choose all that apply)"));
      sHeader.appendChild(el("span", "act-pool-count", sensationCount + " selected"));
      sPool.appendChild(sHeader);
      sensations.forEach(function (s) {
        var isSelected = Boolean(selectedSensations[s]);
        var chip = el("button", "act-chip" + (isSelected ? " is-selected" : ""), s);
        chip.type = "button";
        chip.disabled = submitted;
        chip.setAttribute("aria-pressed", isSelected ? "true" : "false");
        chip.addEventListener("click", function () {
          selectedSensations[s] = !selectedSensations[s];
          if (!selectedSensations[s]) delete selectedSensations[s];
          draw();
        });
        sPool.appendChild(chip);
      });
      container.appendChild(sPool);

      if (cfg.important_note) {
        var note = el("div", "act-callout act-callout--warn");
        note.appendChild(el("div", "act-callout-label", "Important Note"));
        note.appendChild(document.createTextNode(cfg.important_note));
        container.appendChild(note);
      }
      var actions = el("div", "act-actions");
      var btn = el("button", "act-btn act-btn--primary", submitted ? "Completed" : "Submit Body Map");
      btn.type = "button";
      btn.disabled = submitted || !progress.readyToSubmit;
      btn.addEventListener("click", function () {
        if (submitted || !progress.readyToSubmit) return;
        submitted = true;
        notifyComplete(cfg, {
          body_parts: Object.keys(selectedParts),
          sensations: Object.keys(selectedSensations),
        });
        draw();
      });
      actions.appendChild(btn);
      container.appendChild(actions);

      if (submitted) {
        renderBodyMapFeedback(container, cfg.completion_feedback || DEFAULT_BODY_MAP_FEEDBACK);
      }
    }
    draw();
  }

  function renderMatchingPairs(body, cfg) {
    var pairs = (cfg.pairs || []).map(function (p, idx) {
      return Object.assign({ pair_id: p.pair_id || "pair_" + idx }, p);
    });
    var meanings = [];
    pairs.forEach(function (p) {
      if (meanings.indexOf(p.correct_meaning) === -1) meanings.push(p.correct_meaning);
    });
    var placements = {};
    var selectedId = null;
    var submitted = false;

    var container = el("div");
    body.appendChild(container);

    function draw() {
      container.innerHTML = "";
      var pool = el("div", "act-pool");
      pool.appendChild(el("div", "act-pool-title", "Items to Match (click or drag into a target below)"));
      var unplaced = pairs.filter(function (p) { return !placements[p.pair_id]; });
      if (!unplaced.length) {
        pool.appendChild(el("span", "act-bucket-empty", "All items matched. Click 'Check Answers' below."));
      } else {
        unplaced.forEach(function (p) {
          var chip = el("button", "act-chip" + (selectedId === p.pair_id ? " is-selected" : ""), p.term);
          chip.type = "button";
          chip.draggable = !submitted;
          chip.addEventListener("dragstart", function (e) {
            e.dataTransfer.setData("text/plain", p.pair_id);
            selectedId = p.pair_id;
          });
          chip.addEventListener("click", function () {
            if (submitted) return;
            selectedId = selectedId === p.pair_id ? null : p.pair_id;
            draw();
          });
          pool.appendChild(chip);
        });
      }
      container.appendChild(pool);

      var grid = el("div", "act-buckets");
      meanings.forEach(function (m) {
        var box = el("div", "act-bucket" + (selectedId && !submitted ? " is-drop-ready" : ""));
        box.appendChild(el("div", "act-bucket-header", m));
        box.addEventListener("dragover", function (e) { e.preventDefault(); });
        box.addEventListener("drop", function (e) {
          e.preventDefault();
          if (submitted) return;
          var id = e.dataTransfer.getData("text/plain") || selectedId;
          if (id) {
            placements[id] = m;
            selectedId = null;
            draw();
          }
        });
        box.addEventListener("click", function () {
          if (submitted || !selectedId) return;
          placements[selectedId] = m;
          selectedId = null;
          draw();
        });

        var assigned = pairs.filter(function (p) { return placements[p.pair_id] === m; });
        if (!assigned.length) {
          box.appendChild(el("div", "act-bucket-empty", "Drop or click here"));
        } else {
          assigned.forEach(function (p) {
            var isCorrect = p.correct_meaning === m;
            var row = el("div", "act-placed-item" + (submitted ? (isCorrect ? " is-correct" : " is-incorrect") : ""));
            var top = el("div", "act-placed-top");
            top.appendChild(el("span", "", p.term));
            if (!submitted) {
              var rm = el("button", "act-remove-btn", "Remove");
              rm.type = "button";
              rm.addEventListener("click", function (e) {
                e.stopPropagation();
                delete placements[p.pair_id];
                draw();
              });
              top.appendChild(rm);
            }
            row.appendChild(top);
            if (submitted && !isCorrect) {
              row.appendChild(el("div", "act-item-feedback", "Matches: \"" + p.correct_meaning + "\""));
            }
            box.appendChild(row);
          });
        }
        grid.appendChild(box);
      });
      container.appendChild(grid);

      if (cfg.important_note) {
        var note = el("div", "act-callout act-callout--warn");
        note.appendChild(el("div", "act-callout-label", "Important Note"));
        note.appendChild(document.createTextNode(cfg.important_note));
        container.appendChild(note);
      }
      var actions = el("div", "act-actions");
      var checkBtn = el("button", "act-btn act-btn--primary", "Check Answers");
      checkBtn.type = "button";
      checkBtn.disabled = Object.keys(placements).length !== pairs.length || submitted;
      checkBtn.addEventListener("click", function () {
        submitted = true;
        var correctCount = pairs.filter(function (p) { return placements[p.pair_id] === p.correct_meaning; }).length;
        if (correctCount === pairs.length) {
          notifyComplete(cfg, { placements: placements, score: correctCount, total: pairs.length });
        }
        draw();
      });
      var resetBtn = el("button", "act-btn act-btn--secondary", "Reset");
      resetBtn.type = "button";
      resetBtn.addEventListener("click", function () {
        placements = {};
        selectedId = null;
        submitted = false;
        draw();
      });
      actions.appendChild(checkBtn);
      actions.appendChild(resetBtn);
      container.appendChild(actions);

      if (submitted) {
        var correctCount = pairs.filter(function (p) { return placements[p.pair_id] === p.correct_meaning; }).length;
        var allOk = correctCount === pairs.length;
        container.appendChild(el("div", "act-summary " + (allOk ? "act-summary--ok" : "act-summary--err"),
          allOk ? "Excellent! All " + pairs.length + " pairs matched correctly." : "You matched " + correctCount + " of " + pairs.length + " correctly. Click Reset to try again."));
      }
    }
    draw();
  }

  function renderChoiceList(body, cfg, items, isScenario) {
    var selections = {};
    var reflectionVal = "";
    var submitted = false;
    var reflectionSource = cfg.reflection || cfg.reflection_question;
    var hasReflection = Boolean(reflectionSource && (typeof reflectionSource === "string" || reflectionSource.question));
    var reflectionRequired = Boolean(reflectionSource && typeof reflectionSource === "object" && reflectionSource.required);
    var container = el("div");
    body.appendChild(container);

    function canSubmit() {
      return !submitted && Object.keys(selections).length >= items.length && (!reflectionRequired || reflectionVal.trim().length > 0);
    }

    function draw() {
      container.innerHTML = "";
      items.forEach(function (q, idx) {
        var qId = q.id || q.question_id || q.scenario_id || ("q_" + idx);
        var block = el("div", "act-question-block");
        if (q.category) {
          block.appendChild(el("div", "act-callout-label", q.category));
        }
        if (q.situation && q.question) {
          var sitBox = el("div", "act-callout");
          sitBox.appendChild(document.createTextNode(q.situation));
          block.appendChild(sitBox);
          block.appendChild(el("div", "act-question-title", (items.length > 1 ? (idx + 1) + ". " : "") + q.question));
        } else {
          var promptText = q.scenario || q.question || q.prompt || q.title || ("Question " + (idx + 1));
          block.appendChild(el("div", "act-question-title", (items.length > 1 ? (idx + 1) + ". " : "") + promptText));
        }

        var opts = el("div", "act-options");
        var derivedBest = q.best_answer || q.correct_answer || q.correct_option;
        if (!derivedBest && Array.isArray(q.options)) {
          q.options.forEach(function (opt, oIdx) {
            if (!derivedBest && opt && typeof opt === "object" && opt.is_correct === true) {
              derivedBest = opt.id || opt.option_id || String.fromCharCode(65 + oIdx);
            }
          });
        }
        (q.options || []).forEach(function (opt, oIdx) {
          var rawOptId = typeof opt === "string" ? null : (opt.id || opt.option_id);
          var optId = typeof opt === "string" ? opt : (rawOptId || String.fromCharCode(65 + oIdx));
          var optText = typeof opt === "string" ? opt : (opt.text || opt.label || optId);
          var isSelected = selections[qId] === optId;
          var best = derivedBest;
          var isCorrect = best && optId === best;
          var cls = "act-option-btn";
          if (submitted && best) {
            if (isCorrect) cls += " is-correct";
            else if (isSelected) cls += " is-incorrect";
          } else if (isSelected) {
            cls += " is-selected";
          }

          var btn = el("button", cls);
          btn.type = "button";
          btn.disabled = submitted;
          if (rawOptId) {
            btn.appendChild(el("span", "act-option-key", rawOptId));
          } else {
            btn.appendChild(el("span", "act-option-key", String.fromCharCode(65 + oIdx)));
          }
          btn.appendChild(el("span", "", optText));
          btn.addEventListener("click", function () {
            selections[qId] = optId;
            draw();
          });
          opts.appendChild(btn);
        });
        block.appendChild(opts);

        if (submitted) {
          var chosen = selections[qId];
          var bestAns = derivedBest;
          var chosenOpt = (q.options || []).find(function (opt, oIdx) {
            var oid = typeof opt === "string" ? opt : (opt.id || opt.option_id || String.fromCharCode(65 + oIdx));
            return oid === chosen;
          });
          var fb = "";
          if (chosenOpt && typeof chosenOpt === "object" && chosenOpt.feedback) {
            fb = chosenOpt.feedback;
          } else if (q.feedback && typeof q.feedback === "object") {
            fb = q.feedback[chosen] || (chosen === bestAns ? q.feedback.correct : q.feedback.incorrect) || "";
          } else if (typeof q.feedback === "string") {
            fb = q.feedback;
          } else if (q.explanation) {
            fb = q.explanation;
          }
          if (fb) {
            var ok = !bestAns || chosen === bestAns;
            block.appendChild(el("div", "act-summary " + (ok ? "act-summary--ok" : "act-summary--info"), fb));
          }
        }
        container.appendChild(block);
      });

      var submitBtn = el("button", "act-btn act-btn--primary", submitted ? "Completed" : "Check & Submit");
      submitBtn.type = "button";
      submitBtn.disabled = !canSubmit();

      if (hasReflection) {
        var refPrompt = typeof reflectionSource === "string" ? reflectionSource : reflectionSource.question;
        var pg = el("div", "act-prompt-group");
        pg.appendChild(el("label", "act-prompt-label", refPrompt + (reflectionRequired ? " *" : "")));
        var ta = el("textarea", "act-textarea");
        ta.value = reflectionVal;
        ta.disabled = submitted;
        ta.placeholder = reflectionRequired ? "Write your reflection (required)..." : "Write your reflection (optional)...";
        ta.addEventListener("input", function (e) {
          reflectionVal = e.target.value;
          submitBtn.disabled = !canSubmit();
        });
        pg.appendChild(ta);
        container.appendChild(pg);
      }

      if (cfg.important_note) {
        var note = el("div", "act-callout act-callout--warn");
        note.appendChild(el("div", "act-callout-label", "Important Note"));
        note.appendChild(document.createTextNode(cfg.important_note));
        container.appendChild(note);
      }
      var actions = el("div", "act-actions");
      submitBtn.addEventListener("click", function () {
        submitted = true;
        var evidence = { answers: selections, kind: isScenario ? "scenario_choice" : "multiple_choice" };
        if (hasReflection) {
          evidence.reflection = reflectionVal;
        }
        notifyComplete(cfg, evidence);
        draw();
      });
      var resetBtn = el("button", "act-btn act-btn--secondary", "Reset");
      resetBtn.type = "button";
      resetBtn.addEventListener("click", function () {
        selections = {};
        reflectionVal = "";
        submitted = false;
        draw();
      });
      actions.appendChild(submitBtn);
      actions.appendChild(resetBtn);
      container.appendChild(actions);

      if (submitted) {
        var completionMsg = cfg.completion_feedback || cfg.completion_message || "Responses submitted and recorded.";
        container.appendChild(el("div", "act-summary act-summary--ok", completionMsg));
      }
    }
    draw();
  }

  function renderSequenceOrdering(body, cfg) {
    var stages = (cfg.stages || []).slice();
    var correctOrder = cfg.correct_order || [];
    var current = stages.slice();
    var reflectionVal = "";
    var submitted = false;
    var reflectionSource = cfg.reflection || cfg.reflection_question;
    var hasReflection = Boolean(reflectionSource && (typeof reflectionSource === "string" || reflectionSource.question));
    var reflectionRequired = Boolean(reflectionSource && typeof reflectionSource === "object" && reflectionSource.required);

    var container = el("div");
    body.appendChild(container);

    function canCheck() {
      return !submitted && (!reflectionRequired || reflectionVal.trim().length > 0);
    }

    function draw() {
      container.innerHTML = "";
      if (cfg.scenario) {
        var sc = el("div", "act-callout");
        sc.appendChild(el("div", "act-callout-label", "Scenario"));
        sc.appendChild(document.createTextNode(cfg.scenario));
        container.appendChild(sc);
      }
      var list = el("div", "act-seq-list");
      current.forEach(function (st, idx) {
        var label = typeof st === "string" ? st : (st.label || st.title || st.text || st.id);
        var stId = typeof st === "string" ? st : (st.id || label);
        var expected = correctOrder[idx];
        var isCorrect = expected && (stId === expected || label === expected);
        var row = el("div", "act-seq-row" + (submitted && correctOrder.length ? (isCorrect ? " is-correct" : " is-incorrect") : ""));
        row.appendChild(el("span", "", (idx + 1) + ". " + label));
        if (!submitted) {
          var ctrls = el("div", "act-seq-controls");
          var up = el("button", "act-icon-btn", "Up");
          up.type = "button";
          up.disabled = idx === 0;
          up.addEventListener("click", function () {
            var tmp = current[idx - 1];
            current[idx - 1] = current[idx];
            current[idx] = tmp;
            draw();
          });
          var dn = el("button", "act-icon-btn", "Down");
          dn.type = "button";
          dn.disabled = idx === current.length - 1;
          dn.addEventListener("click", function () {
            var tmp = current[idx + 1];
            current[idx + 1] = current[idx];
            current[idx] = tmp;
            draw();
          });
          ctrls.appendChild(up);
          ctrls.appendChild(dn);
          row.appendChild(ctrls);
        }
        list.appendChild(row);
      });
      container.appendChild(list);

      var checkBtn = el("button", "act-btn act-btn--primary", "Check Order");
      checkBtn.type = "button";
      checkBtn.disabled = !canCheck();

      if (hasReflection) {
        var refPrompt = typeof reflectionSource === "string" ? reflectionSource : reflectionSource.question;
        var pg = el("div", "act-prompt-group");
        pg.appendChild(el("label", "act-prompt-label", refPrompt + (reflectionRequired ? " *" : "")));
        var ta = el("textarea", "act-textarea");
        ta.value = reflectionVal;
        ta.disabled = submitted;
        ta.placeholder = reflectionRequired ? "Write your reflection (required)..." : "Write your reflection (optional)...";
        ta.addEventListener("input", function (e) {
          reflectionVal = e.target.value;
          checkBtn.disabled = !canCheck();
        });
        pg.appendChild(ta);
        container.appendChild(pg);
      }

      if (cfg.important_note) {
        var note = el("div", "act-callout act-callout--warn");
        note.appendChild(el("div", "act-callout-label", "Important Note"));
        note.appendChild(document.createTextNode(cfg.important_note));
        container.appendChild(note);
      }
      var actions = el("div", "act-actions");
      checkBtn.addEventListener("click", function () {
        submitted = true;
        var allOk = !correctOrder.length || current.every(function (st, idx) {
          var stId = typeof st === "string" ? st : (st.id || st.label || st.title);
          return stId === correctOrder[idx];
        });
        if (allOk) {
          var ev = { order: current };
          if (hasReflection) ev.reflection = reflectionVal;
          notifyComplete(cfg, ev);
        }
        draw();
      });
      var resetBtn = el("button", "act-btn act-btn--secondary", "Reset");
      resetBtn.type = "button";
      resetBtn.addEventListener("click", function () {
        current = stages.slice();
        reflectionVal = "";
        submitted = false;
        draw();
      });
      actions.appendChild(checkBtn);
      actions.appendChild(resetBtn);
      container.appendChild(actions);

      if (submitted) {
        var allOk = !correctOrder.length || current.every(function (st, idx) {
          var stId = typeof st === "string" ? st : (st.id || st.label || st.title);
          return stId === correctOrder[idx];
        });
        var msg = allOk
          ? (cfg.completion_message || (cfg.feedback && cfg.feedback.correct) || "Correct! You arranged all stages in the right sequence.")
          : ((cfg.feedback && cfg.feedback.incorrect) || "Some stages are out of order. Click Reset and try again.");
        container.appendChild(el("div", "act-summary " + (allOk ? "act-summary--ok" : "act-summary--err"), msg));
      }
    }
    draw();
  }

  function renderInteractiveDialogue(body, cfg) {
    if (Array.isArray(cfg.breakdown_rows) && Array.isArray(cfg.components)) {
      var bucketsCfg = Object.assign({}, cfg, {
        buckets: cfg.components,
        items: cfg.breakdown_rows.map(function (r, idx) {
          return {
            id: r.id || "row_" + idx,
            text: r.moment,
            correct_bucket: r.component,
            feedback: r.detail || "",
          };
        }),
      });
      renderBucketDragDrop(body, bucketsCfg);
      return;
    }

    if (cfg.context) {
      var ctx = el("div", "act-callout");
      ctx.appendChild(el("div", "act-callout-label", "Context"));
      ctx.appendChild(document.createTextNode(cfg.context));
      body.appendChild(ctx);
    }

    var dlg = el("div", "act-dialogue");
    (cfg.dialogue_lines || []).forEach(function (line) {
      var item = el("div", "act-dialogue-line");
      item.appendChild(el("span", "act-dialogue-speaker", (line.speaker || "Speaker") + ":"));
      item.appendChild(document.createTextNode(line.text || ""));
      dlg.appendChild(item);
    });
    body.appendChild(dlg);

    var completed = false;
    var actions = el("div", "act-actions");
    var btn = el("button", "act-btn act-btn--primary", "Mark Dialogue Completed");
    btn.type = "button";
    btn.addEventListener("click", function () {
      if (completed) return;
      completed = true;
      btn.disabled = true;
      btn.textContent = "Completed";
      notifyComplete(cfg, { dialogue_reviewed: true });
      body.appendChild(el("div", "act-summary act-summary--ok", "Dialogue activity completed."));
    });
    actions.appendChild(btn);
    body.appendChild(actions);
  }

  function renderGuidedPracticeSteps(body, cfg) {
    var steps = cfg.steps || [];
    var prompts = cfg.prompts || [];
    var checked = {};
    var responses = {};
    var submitted = false;

    var container = el("div");
    body.appendChild(container);

    function draw() {
      container.innerHTML = "";
      if (steps.length) {
        var list = el("div", "act-steps");
        steps.forEach(function (st, idx) {
          var text = typeof st === "string" ? st : (st.text || st.instruction || st.step || JSON.stringify(st));
          var lbl = el("label", "act-step-item" + (checked[idx] ? " is-checked" : ""));
          var cb = document.createElement("input");
          cb.type = "checkbox";
          cb.checked = Boolean(checked[idx]);
          cb.disabled = submitted;
          cb.addEventListener("change", function () {
            checked[idx] = cb.checked;
            draw();
          });
          lbl.appendChild(cb);
          lbl.appendChild(el("span", "", text));
          list.appendChild(lbl);
        });
        container.appendChild(list);
      }

      prompts.forEach(function (p, idx) {
        var pText = typeof p === "string" ? p : (p.prompt || p.question || p.label || ("Prompt " + (idx + 1)));
        var pg = el("div", "act-prompt-group");
        pg.appendChild(el("label", "act-prompt-label", pText));
        var ta = el("textarea", "act-textarea");
        ta.value = responses[idx] || "";
        ta.disabled = submitted;
        ta.placeholder = "Write your thoughts here...";
        ta.addEventListener("input", function (e) { responses[idx] = e.target.value; });
        pg.appendChild(ta);
        container.appendChild(pg);
      });

      if (cfg.important_note) {
        var note = el("div", "act-callout act-callout--warn");
        note.appendChild(el("div", "act-callout-label", "Important Note"));
        note.appendChild(document.createTextNode(cfg.important_note));
        container.appendChild(note);
      }
      var actions = el("div", "act-actions");
      var btn = el("button", "act-btn act-btn--primary", submitted ? "Completed" : "Complete Practice");
      btn.type = "button";
      btn.disabled = submitted || (steps.length > 0 && Object.keys(checked).filter(function (k) { return checked[k]; }).length < steps.length);
      btn.addEventListener("click", function () {
        submitted = true;
        notifyComplete(cfg, { checked_steps: checked, responses: responses });
        draw();
      });
      actions.appendChild(btn);
      container.appendChild(actions);

      if (submitted) {
        container.appendChild(el("div", "act-summary act-summary--ok", "Practice completed! Well done."));
      }
    }
    draw();
  }

  function renderStructuredPrompts(body, cfg) {
    if (Array.isArray(cfg.materials) && cfg.materials.length) {
      var mat = el("div", "act-callout");
      mat.appendChild(el("div", "act-callout-label", "Materials"));
      mat.appendChild(document.createTextNode(cfg.materials.join(", ")));
      body.appendChild(mat);
    }
    if (Array.isArray(cfg.steps) && cfg.steps.length) {
      var stBox = el("div", "act-callout");
      stBox.appendChild(el("div", "act-callout-label", "Steps"));
      var ul = document.createElement("ol");
      ul.style.margin = "4px 0 0 18px";
      ul.style.padding = "0";
      cfg.steps.forEach(function (s) {
        ul.appendChild(el("li", "", typeof s === "string" ? s : (s.text || s.instruction || "")));
      });
      stBox.appendChild(ul);
      body.appendChild(stBox);
    }

    var prompts = cfg.prompts || [];
    var responses = {};
    var submitted = false;
    var container = el("div");
    body.appendChild(container);

    function draw() {
      container.innerHTML = "";
      prompts.forEach(function (p, idx) {
        var pText = typeof p === "string" ? p : (p.prompt || p.question || p.label || ("Prompt " + (idx + 1)));
        var pg = el("div", "act-prompt-group");
        pg.appendChild(el("label", "act-prompt-label", pText));
        var ta = el("textarea", "act-textarea");
        ta.value = responses[idx] || "";
        ta.disabled = submitted;
        ta.placeholder = "Write your response here...";
        ta.addEventListener("input", function (e) { responses[idx] = e.target.value; });
        pg.appendChild(ta);
        container.appendChild(pg);
      });

      if (cfg.important_note) {
        var note = el("div", "act-callout act-callout--warn");
        note.appendChild(el("div", "act-callout-label", "Important Note"));
        note.appendChild(document.createTextNode(cfg.important_note));
        container.appendChild(note);
      }
      var actions = el("div", "act-actions");
      var btn = el("button", "act-btn act-btn--primary", submitted ? "Submitted" : "Submit Reflection");
      btn.type = "button";
      btn.disabled = submitted;
      btn.addEventListener("click", function () {
        var hasText = prompts.length === 0 || Object.keys(responses).some(function (k) { return (responses[k] || "").trim().length > 0; });
        if (!hasText) {
          alert("Please write at least one response before submitting.");
          return;
        }
        submitted = true;
        var combined = Object.keys(responses).map(function (k) { return responses[k]; }).filter(Boolean).join("\n\n");
        notifyComplete(cfg, { reflection: combined, responses: responses });
        draw();
      });
      actions.appendChild(btn);
      container.appendChild(actions);

      if (submitted) {
        container.appendChild(el("div", "act-summary act-summary--ok", "Your responses have been saved."));
      }
    }
    draw();
  }

  function renderStrategySelection(body, cfg) {
    var strategies = cfg.strategies || [];
    var reflections = cfg.reflection_questions || [];
    var selected = {};
    var answers = {};
    var submitted = false;
    var container = el("div");
    body.appendChild(container);

    function draw() {
      container.innerHTML = "";
      var pool = el("div", "act-options");
      strategies.forEach(function (st, idx) {
        var title = typeof st === "string" ? st : (st.title || st.name || st.strategy || ("Strategy " + (idx + 1)));
        var desc = typeof st === "string" ? "" : (st.description || st.detail || "");
        var btn = el("button", "act-option-btn" + (selected[idx] ? " is-selected" : ""));
        btn.type = "button";
        btn.disabled = submitted;
        btn.appendChild(el("span", "act-option-key", String(idx + 1)));
        var wrap = el("div");
        wrap.appendChild(el("div", "", title));
        if (desc) wrap.appendChild(el("div", "act-item-feedback", desc));
        btn.appendChild(wrap);
        btn.addEventListener("click", function () {
          selected[idx] = !selected[idx];
          if (!selected[idx]) delete selected[idx];
          draw();
        });
        pool.appendChild(btn);
      });
      container.appendChild(pool);

      reflections.forEach(function (q, idx) {
        var pg = el("div", "act-prompt-group");
        pg.style.marginTop = "14px";
        pg.appendChild(el("label", "act-prompt-label", q));
        var ta = el("textarea", "act-textarea");
        ta.value = answers[idx] || "";
        ta.disabled = submitted;
        ta.placeholder = "Write your reflection...";
        ta.addEventListener("input", function (e) { answers[idx] = e.target.value; });
        pg.appendChild(ta);
        container.appendChild(pg);
      });

      if (cfg.important_note) {
        var note = el("div", "act-callout act-callout--warn");
        note.appendChild(el("div", "act-callout-label", "Important Note"));
        note.appendChild(document.createTextNode(cfg.important_note));
        container.appendChild(note);
      }
      var actions = el("div", "act-actions");
      var btn = el("button", "act-btn act-btn--primary", submitted ? "Completed" : "Submit Selection");
      btn.type = "button";
      btn.disabled = submitted || Object.keys(selected).length === 0;
      btn.addEventListener("click", function () {
        submitted = true;
        notifyComplete(cfg, { selected_strategies: Object.keys(selected), reflections: answers });
        draw();
      });
      actions.appendChild(btn);
      container.appendChild(actions);

      if (submitted) {
        container.appendChild(el("div", "act-summary act-summary--ok", "Strategy selection recorded!"));
      }
    }
    draw();
  }

  function renderInterdependenceMeal(body, cfg) {
    if (Array.isArray(cfg.roles_example) && cfg.roles_example.length) {
      var box = el("div", "act-callout");
      box.appendChild(el("div", "act-callout-label", "Example Meal Connections"));
      var ul = document.createElement("ul");
      ul.style.margin = "6px 0 0 18px";
      cfg.roles_example.forEach(function (r) {
        var txt = typeof r === "string" ? r : ((r.role || r.name || "") + (r.description ? ": " + r.description : ""));
        ul.appendChild(el("li", "", txt));
      });
      box.appendChild(ul);
      body.appendChild(box);
    }
    var promptCfg = Object.assign({}, cfg, {
      prompts: [cfg.second_task || "List the people and roles behind a meal you had today, and reflect on how they are connected to you."],
    });
    renderStructuredPrompts(body, promptCfg);
  }

  function renderNaikanPractice(body, cfg) {
    if (cfg.important_note) {
      var note = el("div", "act-callout act-callout--warn");
      note.appendChild(el("div", "act-callout-label", "Important Note"));
      note.appendChild(document.createTextNode(cfg.important_note));
      body.appendChild(note);
    }
    var promptCfg = Object.assign({}, cfg, {
      prompts: (cfg.questions || []).map(function (q) {
        return typeof q === "string" ? q : (q.question + (q.purpose ? " (" + q.purpose + ")" : ""));
      }),
    });
    renderStructuredPrompts(body, promptCfg);
  }

  function renderLumiEmbed(body, cfg) {
    var wrap = el("div");
    var requireH5p = Boolean(cfg.require_h5p_completion);
    var totalQuestions = (cfg.scoring && cfg.scoring.total_questions) || 0;
    var completed = false;
    var lastResult = null;

    var statusContainer = null;
    if (requireH5p) {
      statusContainer = el("div");
      wrap.appendChild(statusContainer);
    }

    function drawH5pStatus() {
      if (!statusContainer) return;
      statusContainer.innerHTML = "";
      var pct = 0;
      var labelText = totalQuestions ? "0 of " + totalQuestions + " checked" : "Waiting for submission";
      var statusText = "Complete the activity and click Check";
      if (lastResult) {
        var max = lastResult.maxScore || totalQuestions;
        var raw = typeof lastResult.score === "number" ? lastResult.score : 0;
        pct = max > 0 ? Math.max(0, Math.min(100, Math.round((raw / max) * 100))) : (lastResult.passed ? 100 : 0);
        labelText = max > 0 ? raw + " of " + max + " points" : (lastResult.passed ? "Completed" : "Try again");
        statusText = lastResult.passed
          ? "Completed (" + pct + "%)"
          : "Score " + pct + "% — review and Retry to get 100%";
      }
      var progressBox = el("div", "act-progress");
      var progressHeader = el("div", "act-progress-header");
      progressHeader.appendChild(el("span", "", labelText));
      progressHeader.appendChild(el("span", "act-progress-status", statusText));
      progressBox.appendChild(progressHeader);
      var track = el("div", "act-progress-track");
      track.setAttribute("role", "progressbar");
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", "100");
      track.setAttribute("aria-valuenow", String(pct));
      var fill = el("div", "act-progress-fill");
      fill.style.width = pct + "%";
      track.appendChild(fill);
      progressBox.appendChild(track);
      statusContainer.appendChild(progressBox);

      if (lastResult) {
        var summary = el("div", "act-summary " + (lastResult.passed ? "act-summary--ok" : "act-summary--err"));
        summary.setAttribute("role", "status");
        summary.textContent = lastResult.passed
          ? "Excellent! All concepts sorted correctly. Activity completed."
          : "You scored " + lastResult.score + " of " + (lastResult.maxScore || totalQuestions) + ". Review the feedback in the activity and click Retry to try again.";
        statusContainer.appendChild(summary);
      }
    }

    var iframe = document.createElement("iframe");
    iframe.src = cfg.lumi_src;
    iframe.title = cfg.title || "Interactive Activity";
    iframe.style.width = "100%";
    iframe.style.height = "540px";
    iframe.style.border = "1px solid var(--act-border)";
    iframe.style.borderRadius = "10px";
    iframe.allowFullscreen = true;
    wrap.appendChild(iframe);

    if (requireH5p) {
      drawH5pStatus();
      window.addEventListener("message", function (event) {
        if (event.origin && window.location && window.location.origin && event.origin !== window.location.origin) return;
        var data = event.data;
        if (!data || data.type !== "LUMI_H5P_RESULT") return;
        if (data.itemId && cfg.item_id && data.itemId !== cfg.item_id) return;
        lastResult = {
          score: typeof data.score === "number" ? data.score : 0,
          maxScore: typeof data.maxScore === "number" ? data.maxScore : totalQuestions,
          passed: Boolean(data.passed),
        };
        drawH5pStatus();
        if (lastResult.passed && !completed) {
          completed = true;
          notifyComplete(cfg, {
            completed: true,
            source: "lumi_embed",
            lumi_src: cfg.lumi_src,
            score: lastResult.score,
            total: lastResult.maxScore,
            percentage: 100,
          });
        }
      });
    } else {
      var actions = el("div", "act-actions");
      var btn = el("button", "act-btn act-btn--primary", "Mark Activity Completed");
      btn.type = "button";
      btn.addEventListener("click", function () {
        if (completed) return;
        completed = true;
        btn.disabled = true;
        btn.textContent = "Completed";
        notifyComplete(cfg, { source: "lumi_embed", lumi_src: cfg.lumi_src });
        wrap.appendChild(el("div", "act-summary act-summary--ok", "Activity marked as completed."));
      });
      actions.appendChild(btn);
      wrap.appendChild(actions);
    }
    body.appendChild(wrap);
  }

  function boot() {
    try {
      if (
        window.frameElement
        && window.frameElement.closest
        && window.frameElement.closest(".activity-popup-modal, .skill8-activity-modal")
      ) {
        document.documentElement.dataset.inPopup = "true";
      }
    } catch (_e) {
      // Cross-origin frame
    }

    var raw = window.ACTIVITY_CONFIG;
    var root = document.getElementById("activity-root");
    if (!root) return;
    if (!raw) {
      root.appendChild(el("div", "act-summary act-summary--err", "Missing ACTIVITY_CONFIG."));
      return;
    }

    var cfg = normalizeConfig(raw);
    document.title = (cfg.title || "Activity") + " — Empathy Learning";

    var shell = el("main", "act-shell");
    var card = el("article", "act-card");
    card.appendChild(renderHeader(cfg));
    var body = el("div", "act-body");

    switch (cfg._renderer) {
      case "interactive_lumi_embed":
        renderLumiEmbed(body, cfg);
        break;
      case "multi_bucket_drag_drop":
        renderBucketDragDrop(body, cfg);
        break;
      case "sensation_drag_drop":
        renderSensationDragDrop(body, cfg);
        break;
      case "body_map_sensation":
        renderBodyMapSensation(body, cfg);
        break;
      case "matching_pairs":
        renderMatchingPairs(body, cfg);
        break;
      case "scenario_choice": {
        var scItems = Array.isArray(cfg.scenarios) && cfg.scenarios.length
          ? cfg.scenarios
          : (Array.isArray(cfg.questions) && cfg.questions.length ? cfg.questions : [cfg]);
        renderChoiceList(body, cfg, scItems, true);
        break;
      }
      case "multiple_choice": {
        var mcItems = Array.isArray(cfg.questions) && cfg.questions.length ? cfg.questions : [cfg];
        renderChoiceList(body, cfg, mcItems, false);
        break;
      }
      case "sequence_ordering":
        renderSequenceOrdering(body, cfg);
        break;
      case "interactive_dialogue":
        renderInteractiveDialogue(body, cfg);
        break;
      case "structured_prompts":
        renderStructuredPrompts(body, cfg);
        break;
      case "strategy_selection":
        renderStrategySelection(body, cfg);
        break;
      case "interdependence_meal":
        renderInterdependenceMeal(body, cfg);
        break;
      case "naikan_practice":
        renderNaikanPractice(body, cfg);
        break;
      case "guided_practice_steps":
      default:
        renderGuidedPracticeSteps(body, cfg);
        break;
    }

    card.appendChild(body);
    shell.appendChild(card);
    root.innerHTML = "";
    root.appendChild(shell);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
