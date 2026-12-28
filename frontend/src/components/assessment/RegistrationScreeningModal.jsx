// src/components/assessment/RegistrationScreeningModal.jsx
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FREQUENCY_OPTIONS, FUNCTION_OPTIONS, PHQ9_ITEMS, PHQ9_FUNCTION_TEXT,
  GAD7_ITEMS, ASQ_ITEMS, ASQ_NOW_TEXT, YES_NO, CONTEXT_ITEMS,
  isNotSuitable,
} from "../../utils/screeningData";
import { Question, CrisisPanel, ModalShell, primaryBtn, ghostBtn, plainBtn } from "./TestParts";

const STEPS = ["intro", "phq9", "gad7", "asq", "context"];

/**
 * Props
 *  onComplete(answers) – suitable: go on to the pre-skill popup
 *  onNotSuitable()     – not suitable: counseling info was shown, user pressed the button.
 *                        NOTHING is saved to the backend in this case.
 *  onCancel()          – back to the registration form
 */
export default function RegistrationScreeningModal({ onComplete, onNotSuitable, onCancel }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const [consent, setConsent] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [supportView, setSupportView] = useState(false);
  const [answers, setAnswers] = useState({
    phq9: Array(9).fill(null),
    functional: null,
    gad7: Array(7).fill(null),
    asq: Array(4).fill(null),
    asqNow: null,
    context: {},
  });

  const frequencyOptions = FREQUENCY_OPTIONS.map((o) => ({
    ...o,
    label: t(`assessment.screening.frequency.${o.value}`, o.label),
  }));
  const functionOptions = FUNCTION_OPTIONS.map((o) => ({
    ...o,
    label: t(`assessment.screening.functionOptions.${o.value}`, o.label),
  }));
  const yesNoOptions = YES_NO.map((o) => ({
    ...o,
    label: t(o.value ? "common.yes" : "common.no", o.label),
  }));

  const stepInfo = {
    phq9: {
      title: t("assessment.screening.steps.phq9.title"),
      sub: t("assessment.screening.steps.phq9.sub"),
    },
    gad7: {
      title: t("assessment.screening.steps.gad7.title"),
      sub: t("assessment.screening.steps.gad7.sub"),
    },
    asq: {
      title: t("assessment.screening.steps.asq.title"),
      sub: t("assessment.screening.steps.asq.sub"),
    },
    context: {
      title: t("assessment.screening.steps.context.title"),
    },
  };

  const setItem = (key, index, value) =>
    setAnswers((p) => ({ ...p, [key]: p[key].map((v, i) => (i === index ? value : v)) }));
  const setField = (key, value) => setAnswers((p) => ({ ...p, [key]: value }));
  const setContext = (id, value) =>
    setAnswers((p) => ({ ...p, context: { ...p.context, [id]: value } }));

  const phqTotal = answers.phq9.reduce((a, v) => a + (v ?? 0), 0);
  const showSafety = answers.phq9[8] !== null && answers.phq9[8] >= 1;
  const anyAsqYes = answers.asq.some((v) => v === true);

  const steps = showSafety ? STEPS : STEPS.filter((s) => s !== "asq");

  const complete = {
    phq9: answers.phq9.every((v) => v !== null) && (phqTotal === 0 || answers.functional !== null),
    gad7: answers.gad7.every((v) => v !== null),
    asq: answers.asq.every((v) => v !== null) && (!anyAsqYes || answers.asqNow !== null),
    context: true,
  };

  const key = steps[step];

  const next = () => {
    if (key === "intro") {
      if (!consent) { setShowErrors(true); return; }
    } else if (!complete[key]) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);

    const effectiveAnswers = showSafety
      ? answers
      : { ...answers, asq: Array(4).fill(false), asqNow: null };

    // All scored questions are done after the Safety step (or Worry and tension if Safety is skipped).
    // Not suitable -> show counseling support. No API call, no 2nd test.
    const lastScoredStep = showSafety ? "asq" : "gad7";
    if (key === lastScoredStep && isNotSuitable(effectiveAnswers)) {
      setSupportView(true);
      return;
    }

    if (key === "context") { onComplete(effectiveAnswers); return; }
    setStep((s) => s + 1);
  };

  const back = () => { setShowErrors(false); setStep((s) => Math.max(0, s - 1)); };

  // ---------- Counseling support view ----------
  if (supportView) {
    return (
      <ModalShell
        title={t("assessment.screening.support.title")}
        scrollKey="support"
        footer={
          <button type="button" onClick={onNotSuitable} className={`${primaryBtn} w-full`}>
            {t("common.close")}
          </button>
        }
      >
        <p className="text-sm text-gray-600 leading-relaxed">
          {t("assessment.screening.support.bodyTop")}
        </p>
        <CrisisPanel />
        <p className="text-sm text-gray-600 leading-relaxed">
          {t("assessment.screening.support.bodyBottom")}
        </p>
      </ModalShell>
    );
  }

  const lastLabel = key === "context" ? t("assessment.screening.continue") : t("assessment.screening.next");

  return (
    <ModalShell
      title={t("assessment.screening.title")}
      subtitle={t("assessment.screening.subtitle", { step: step + 1, total: steps.length })}
      progress={(step / (steps.length - 1)) * 100}
      scrollKey={step}
      footer={
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={back} disabled={step === 0} className={ghostBtn}>{t("assessment.screening.back")}</button>
          <button type="button" onClick={onCancel} className={plainBtn}>{t("assessment.screening.cancelRegistration")}</button>
          <button type="button" onClick={next} className={primaryBtn}>{lastLabel}</button>
        </div>
      }
    >
      {key === "intro" && (
        <div className="space-y-5">
          <h3 className="text-lg font-bold text-gray-800">{t("assessment.screening.intro.heading")}</h3>
          <p className="text-sm text-gray-600 leading-relaxed">
            {t("assessment.screening.intro.description")}
          </p>
          <ul className="text-sm text-gray-600 space-y-1.5 list-disc pl-5">
            <li>{t("assessment.screening.intro.bullet1")}</li>
            <li>{t("assessment.screening.intro.bullet2")}</li>
            <li>{t("assessment.screening.intro.bullet3")}</li>
          </ul>
          <div className={`rounded-xl p-4 border-2 ${showErrors && !consent ? "border-red-300 bg-red-50" : "border-indigo-100 bg-indigo-50/50"}`}>
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)}
                className="w-5 h-5 mt-0.5 text-indigo-600 border-2 border-gray-300 rounded focus:ring-2 focus:ring-indigo-500 shrink-0" />
              <span className="text-sm text-gray-700 leading-relaxed">
                {t("assessment.screening.intro.consent")}
              </span>
            </label>
            {showErrors && !consent && <p className="text-red-500 text-xs mt-2">⚠ {t("assessment.screening.intro.consentError")}</p>}
          </div>
        </div>
      )}

      {key !== "intro" && (
        <div>
          <h3 className="text-lg font-bold text-gray-800">{stepInfo[key].title}</h3>
          {stepInfo[key].sub && <p className="text-sm text-gray-500 mt-1">{stepInfo[key].sub}</p>}
        </div>
      )}

      {key === "phq9" && (
        <div className="space-y-3">
          {PHQ9_ITEMS.map((text, i) => (
            <Question key={i} number={i + 1} text={t(`assessment.screening.phq9.${i}`, text)} options={frequencyOptions}
              value={answers.phq9[i]} onChange={(v) => setItem("phq9", i, v)}
              invalid={showErrors && answers.phq9[i] === null} />
          ))}
          {phqTotal > 0 && (
            <Question text={t("assessment.screening.phq9Function", PHQ9_FUNCTION_TEXT)} options={functionOptions}
              value={answers.functional} onChange={(v) => setField("functional", v)}
              invalid={showErrors && answers.functional === null} />
          )}
        </div>
      )}

      {key === "gad7" && (
        <div className="space-y-3">
          {GAD7_ITEMS.map((text, i) => (
            <Question key={i} number={i + 1} text={t(`assessment.screening.gad7.${i}`, text)} options={frequencyOptions}
              value={answers.gad7[i]} onChange={(v) => setItem("gad7", i, v)}
              invalid={showErrors && answers.gad7[i] === null} />
          ))}
        </div>
      )}

      {key === "asq" && (
        <div className="space-y-3">
          {ASQ_ITEMS.map((text, i) => (
            <Question key={i} number={i + 1} text={t(`assessment.screening.asq.${i}`, text)} options={yesNoOptions}
              value={answers.asq[i]} onChange={(v) => setItem("asq", i, v)}
              invalid={showErrors && answers.asq[i] === null} />
          ))}
          {anyAsqYes && (
            <Question text={t("assessment.screening.asqNow", ASQ_NOW_TEXT)} options={yesNoOptions}
              value={answers.asqNow} onChange={(v) => setField("asqNow", v)}
              invalid={showErrors && answers.asqNow === null} />
          )}
        </div>
      )}

      {key === "context" && (
        <div className="space-y-3">
          {CONTEXT_ITEMS.map((q) => (
            <Question
              key={q.id}
              text={t(`assessment.screening.context.${q.id}.text`, q.text)}
              options={q.options.map((o) => ({
                value: o.value,
                label: t(`assessment.screening.context.${q.id}.options.${o.value}`, o.label),
              }))}
              value={answers.context[q.id] ?? null}
              onChange={(v) => setContext(q.id, answers.context[q.id] === v ? null : v)}
            />
          ))}
        </div>
      )}
    </ModalShell>
  );
}