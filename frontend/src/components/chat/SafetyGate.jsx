import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ASQ_ITEMS,
  ASQ_NOW_TEXT,
  CONTEXT_ITEMS,
  FREQUENCY_OPTIONS,
  FUNCTION_OPTIONS,
  GAD7_ITEMS,
  PHQ9_FUNCTION_TEXT,
  PHQ9_ITEMS,
  YES_NO,
} from "../../utils/screeningData";
import { CrisisPanel, ModalShell, Question, primaryBtn } from "../assessment/TestParts";

const initialAnswers = {
  phq9: Array(9).fill(null),
  functional: null,
  gad7: Array(7).fill(null),
  asq: Array(4).fill(null),
  asqNow: null,
  context: {},
};

function ContactList({ contacts, urgentGuidance }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      {urgentGuidance && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 leading-relaxed">
          {urgentGuidance}
        </div>
      )}
      {contacts?.length ? (
        <div className="assessment-modal__tint-box rounded-2xl p-4">
          <p className="assessment-modal__tint-heading font-semibold text-sm mb-2">{t("safety.approvedCounsellor")}</p>
          {contacts.map((contact) => (
            <p key={`${contact.name}-${contact.contact}`} className="text-sm text-gray-800">
              {contact.name}: {contact.contact}
            </p>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 text-xs text-gray-600">
          {t("safety.noContactsConfigured")}
        </div>
      )}
    </div>
  );
}

export default function SafetyGate({ mode, status, onSubmit, onRefreshStatus, loading, error }) {
  const { t } = useTranslation();
  const [answers, setAnswers] = useState(initialAnswers);
  const [showErrors, setShowErrors] = useState(false);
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
  const phqTotal = useMemo(
    () => answers.phq9.reduce((total, value) => total + (value ?? 0), 0),
    [answers.phq9],
  );
  const anyAsqYes = answers.asq.some((value) => value === true);
  const complete = answers.phq9.every((value) => value !== null)
    && (phqTotal === 0 || answers.functional !== null)
    && answers.gad7.every((value) => value !== null)
    && answers.asq.every((value) => value !== null)
    && (!anyAsqYes || answers.asqNow !== null);

  const setItem = (key, index, value) =>
    setAnswers((current) => ({
      ...current,
      [key]: current[key].map((item, itemIndex) => (itemIndex === index ? value : item)),
    }));
  const setField = (key, value) => setAnswers((current) => ({ ...current, [key]: value }));
  const setContext = (key, value) =>
    setAnswers((current) => ({ ...current, context: { ...current.context, [key]: value } }));

  if (mode === "restricted") {
    return (
      <ModalShell
        title={t("safety.restrictedTitle")}
        subtitle={t("safety.restrictedSubtitle")}
        scrollKey="restricted"
      >
        <p className="text-gray-700 leading-relaxed">
          {status?.message || t("safety.restrictedDefaultMsg")}
        </p>
        <div className="assessment-modal__tint-box rounded-2xl p-4 text-sm text-gray-700 space-y-1">
          <p className="assessment-modal__tint-heading font-medium">{t("safety.whatHappensNext")}</p>
          {status?.restriction_expires_at && (
            <p>
              {t("safety.restrictedNextMsg", { date: new Date(status.restriction_expires_at).toLocaleString() })}
            </p>
          )}
        </div>
        <ContactList contacts={status?.counsellor_contacts} urgentGuidance={status?.urgent_guidance} />
        <CrisisPanel />
      </ModalShell>
    );
  }

  if (mode === "pending_authorisation") {
    return (
      <ModalShell
        title={t("safety.pendingTitle")}
        subtitle={t("safety.pendingSubtitle")}
        scrollKey="pending-authorisation"
        footer={onRefreshStatus ? (
          <button
            type="button"
            className={`${primaryBtn} w-full`}
            disabled={loading}
            onClick={onRefreshStatus}
          >
            {loading ? t("safety.checking") : t("safety.checkApproval")}
          </button>
        ) : null}
      >
        <p className="text-gray-700 leading-relaxed">
          {status?.message || t("safety.pendingDefaultMsg")}
        </p>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <ContactList contacts={status?.counsellor_contacts} urgentGuidance={status?.urgent_guidance} />
        <CrisisPanel />
      </ModalShell>
    );
  }

  return (
    <ModalShell
      title={t("safety.screeningTitle")}
      subtitle={t("safety.screeningSubtitle")}
      scrollKey="screening"
      footer={(
        <button
          type="button"
          className={`${primaryBtn} w-full`}
          disabled={!complete || loading}
          onClick={() => {
            if (!complete) {
              setShowErrors(true);
              return;
            }
            onSubmit(answers);
          }}
        >
          {loading ? t("common.saving") : t("safety.submitScreening")}
        </button>
      )}
    >
      <p className="text-sm text-gray-600">
        {t("safety.screeningDisclaimer")}
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="space-y-3">
        {PHQ9_ITEMS.map((text, index) => (
          <Question key={text} number={index + 1} text={t(`assessment.screening.phq9.${index}`, text)} options={frequencyOptions}
            value={answers.phq9[index]} onChange={(value) => setItem("phq9", index, value)}
            invalid={showErrors && answers.phq9[index] === null} />
        ))}
        {phqTotal > 0 && (
          <Question text={t("assessment.screening.phq9Function", PHQ9_FUNCTION_TEXT)} options={functionOptions}
            value={answers.functional} onChange={(value) => setField("functional", value)}
            invalid={showErrors && answers.functional === null} />
        )}
        {GAD7_ITEMS.map((text, index) => (
          <Question key={text} number={index + 1} text={t(`assessment.screening.gad7.${index}`, text)} options={frequencyOptions}
            value={answers.gad7[index]} onChange={(value) => setItem("gad7", index, value)}
            invalid={showErrors && answers.gad7[index] === null} />
        ))}
        {ASQ_ITEMS.map((text, index) => (
          <Question key={text} number={index + 1} text={t(`assessment.screening.asq.${index}`, text)} options={yesNoOptions}
            value={answers.asq[index]} onChange={(value) => setItem("asq", index, value)}
            invalid={showErrors && answers.asq[index] === null} />
        ))}
        {anyAsqYes && (
          <Question text={t("assessment.screening.asqNow", ASQ_NOW_TEXT)} options={yesNoOptions} value={answers.asqNow}
            onChange={(value) => setField("asqNow", value)}
            invalid={showErrors && answers.asqNow === null} />
        )}
        {CONTEXT_ITEMS.map((item) => (
          <Question
            key={item.id}
            text={t(`assessment.screening.context.${item.id}.text`, item.text)}
            options={item.options.map((o) => ({
              value: o.value,
              label: t(`assessment.screening.context.${item.id}.options.${o.value}`, o.label),
            }))}
            value={answers.context[item.id] ?? null}
            onChange={(value) => setContext(item.id, value)}
          />
        ))}
      </div>
      <ContactList contacts={status?.counsellor_contacts} urgentGuidance={status?.urgent_guidance} />
    </ModalShell>
  );
}
