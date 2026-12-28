// src/pages/RegistrationPage.jsx
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../hooks/useAuth";
import { checkUsernameAvailability } from "../api/authApi";
import LanguageSelector from "../components/common/LanguageSelector";
import RegistrationScreeningModal from "../components/assessment/RegistrationScreeningModal";
import RegistrationPreSkillModal from "../components/assessment/RegistrationPreSkillModal";
import RegistrationResultModal from "../components/assessment/RegistrationResultModal";
import LegalModal from "../components/common/LegalModal";
import "./AuthPages.css";

const InputError = ({ msg }) =>
  msg ? <p className="text-red-500 text-xs mt-1">⚠ {msg}</p> : null;

const EyeOpen = () => (
  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 0 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
  </svg>
);

const EyeOff = () => (
  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
  </svg>
);

const ChevronDown = () => (
  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-gray-400">
    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
    </svg>
  </div>
);

const FieldIcon = ({ children }) => (
  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
    {children}
  </div>
);

const USERNAME_PATTERN = /^[a-z0-9_]{3,30}$/;

export default function RegistrationPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { checkRegistration, registerWithAssessments, loading, error, setError } = useAuth();

  const [formData, setFormData] = useState({
    username: "", email: "", password: "", confirmPassword: "",
    gender: "Prefer not to say", agreeToTerms: false,
  });
  const [errors, setErrors] = useState({});
  const [usernameStatus, setUsernameStatus] = useState("idle"); // idle | checking | available | taken
  const [showPw, setShowPw] = useState(false);
  const [showCpw, setShowCpw] = useState(false);

  // "form" -> "screening" -> "preskill" -> "result"
  const [stage, setStage] = useState("form");

  useEffect(() => {
    const username = formData.username;
    if (!USERNAME_PATTERN.test(username)) {
      setUsernameStatus("idle");
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    setUsernameStatus("checking");

    const timer = setTimeout(async () => {
      try {
        const data = await checkUsernameAvailability(username, {
          signal: controller.signal,
        });
        if (!cancelled) {
          setUsernameStatus(data?.available ? "available" : "taken");
        }
      } catch (err) {
        if (
          cancelled ||
          err?.code === "ERR_CANCELED" ||
          err?.name === "CanceledError" ||
          err?.name === "AbortError"
        ) {
          return;
        }
        setUsernameStatus("idle");
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [formData.username]);
  const [screeningAnswers, setScreeningAnswers] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [result, setResult] = useState(null);
  const [legalModal, setLegalModal] = useState(null); // "privacy" | "terms" | null

  const validate = () => {
    const e = {};

    if (!USERNAME_PATTERN.test(formData.username))
      e.username = t("auth.register.errUsernamePattern");
    else if (usernameStatus === "taken")
      e.username = t("auth.register.usernameTaken");

    if (!formData.email.trim())
      e.email = t("auth.register.errEmailRequired");
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim()))
      e.email = t("auth.register.errEmailInvalid");

    if (!formData.password)
      e.password = t("auth.register.errPasswordRequired");
    else if (formData.password.length < 8)
      e.password = t("auth.register.errPasswordMin");
    else if (formData.password.length > 64)
      e.password = t("auth.register.errPasswordMax");
    else if (!/(?=.*[a-z])/.test(formData.password))
      e.password = t("auth.register.errPasswordLower");
    else if (!/(?=.*[A-Z])/.test(formData.password))
      e.password = t("auth.register.errPasswordUpper");
    else if (!/(?=.*\d)/.test(formData.password))
      e.password = t("auth.register.errPasswordNumber");
    else if (!/(?=.*[^A-Za-z0-9])/.test(formData.password))
      e.password = t("auth.register.errPasswordSymbol");

    if (formData.password !== formData.confirmPassword)
      e.confirmPassword = t("auth.register.errPasswordMatch");

    if (!formData.agreeToTerms)
      e.agreeToTerms = t("auth.register.errTerms");

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const nextValue =
      name === "username" ? value.toLowerCase().replace(/\s+/g, "")
      : type === "checkbox" ? checked
      : value;

    setFormData((p) => ({ ...p, [name]: nextValue }));
    if (errors[name]) setErrors((p) => { const n = { ...p }; delete n[name]; return n; });
    if (error) setError(null);
  };

  // Sign Up click: validate -> server check (nothing saved) -> open popup 1
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    const ok = await checkRegistration(formData);
    if (ok) setStage("screening");
  };

  const buildPayload = (extra) => ({
    username: formData.username,
    email: formData.email,
    password: formData.password,
    gender: formData.gender,
    ...extra,
  });

  const backToForm = () => {
    setStage("form");
    setScreeningAnswers(null);
    setSubmitError(null);
  };

  // ----- popup 1 callbacks -----
  const handleScreeningComplete = (answers) => {
    setScreeningAnswers(answers);
    setStage("preskill");
  };

  // Not suitable after test 1: counseling info was shown, nothing was saved.
  const handleNotSuitable = () => {
    setStage("form");
    setScreeningAnswers(null);
    navigate("/");
  };

  // ----- popup 2 callback: final save of everything -----
  const handlePreSkillSubmit = async (preSkillAnswers) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const data = await registerWithAssessments(
        buildPayload({ screening: screeningAnswers, pre_skill: preSkillAnswers })
      );
      setResult(data);
      setStage("result");
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = (hasErr) =>
    `w-full pl-10 pr-4 py-3 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm ${
      hasErr ? "border-red-400 bg-red-50" : "border-gray-200 hover:border-gray-300"
    }`;

  const selectCls =
    "w-full pl-10 pr-8 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 hover:border-gray-300 transition-all appearance-none bg-white cursor-pointer text-sm";

  return (
    <div className="auth-page auth-page--registration relative min-h-screen bg-linear-to-br from-indigo-600 via-purple-600 to-pink-500 flex items-center justify-center p-4 py-10">
      <div className="absolute top-4 right-4 z-10">
        <LanguageSelector variant="light-on-dark" />
      </div>
      <div className="w-full max-w-2xl">

        {/* Header */}
        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/15 backdrop-blur-sm rounded-2xl mb-4 shadow-xl">
            <svg className="w-9 h-9 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8}
                d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-white mb-1">{t("auth.register.title")}</h1>
          <p className="text-indigo-100">{t("auth.register.subtitle")}</p>
        </div>

        {/* Card */}
        <div className="auth-card bg-white rounded-3xl shadow-2xl p-8 md:p-10">

          {/* ❌ API error banner */}
          {error && (
            <div className="mb-5 p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2">
              <svg className="w-5 h-5 text-red-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-red-700 text-sm font-medium">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">

            {/* Username */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                {t("auth.register.usernameLabel")} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <FieldIcon>
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </FieldIcon>
                <input type="text" name="username" value={formData.username} onChange={handleChange}
                  placeholder={t("auth.register.usernamePlaceholder")} className={inputCls(errors.username)} />
              </div>
              {errors.username ? (
                <InputError msg={errors.username} />
              ) : usernameStatus === "checking" ? (
                <p className="text-xs text-gray-500 mt-1">{t("auth.register.usernameChecking")}</p>
              ) : usernameStatus === "available" ? (
                <p className="text-xs text-green-600 mt-1 font-medium">✓ {t("auth.register.usernameAvailable")}</p>
              ) : usernameStatus === "taken" ? (
                <p className="text-xs text-red-500 mt-1 font-medium">⚠ {t("auth.register.usernameTaken")}</p>
              ) : (
                <p className="text-xs text-gray-400 mt-1">{t("auth.register.usernameHint")}</p>
              )}
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                {t("auth.register.emailLabel")} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <FieldIcon>
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </FieldIcon>
                <input type="email" name="email" value={formData.email} onChange={handleChange}
                  placeholder={t("auth.register.emailPlaceholder")} className={inputCls(errors.email)} />
              </div>
              <InputError msg={errors.email} />
            </div>

            {/* Passwords */}
            <div className="grid md:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  {t("auth.register.passwordLabel")} <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <FieldIcon>
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </FieldIcon>
                  <input type={showPw ? "text" : "password"} name="password"
                    value={formData.password} onChange={handleChange} placeholder={t("auth.register.passwordPlaceholder")}
                    className={`${inputCls(errors.password)} pr-12`} />
                  <button type="button" onClick={() => setShowPw(!showPw)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600">
                    {showPw ? <EyeOff /> : <EyeOpen />}
                  </button>
                </div>
                <InputError msg={errors.password} />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  {t("auth.register.confirmPasswordLabel")} <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <FieldIcon>
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </FieldIcon>
                  <input type={showCpw ? "text" : "password"} name="confirmPassword"
                    value={formData.confirmPassword} onChange={handleChange} placeholder={t("auth.register.confirmPasswordPlaceholder")}
                    className={`${inputCls(errors.confirmPassword)} pr-12`} />
                  <button type="button" onClick={() => setShowCpw(!showCpw)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600">
                    {showCpw ? <EyeOff /> : <EyeOpen />}
                  </button>
                </div>
                <InputError msg={errors.confirmPassword} />
              </div>
            </div>

            {/* Gender */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                {t("auth.register.genderLabel")}
              </label>
              <div className="relative">
                <FieldIcon>
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </FieldIcon>
                <select name="gender" value={formData.gender} onChange={handleChange} className={selectCls}>
                  <option value="Female">{t("profile.genders.Female")}</option>
                  <option value="Male">{t("profile.genders.Male")}</option>
                  {/*<option value="Non-binary">Non-binary</option>*/}
                  <option value="Prefer not to say">{t("profile.genders.Prefer not to say")}</option>
                </select>
                <ChevronDown />
              </div>
            </div>

            {/* Terms */}
            <div className={`rounded-xl p-4 border-2 transition-colors ${
              errors.agreeToTerms ? "border-red-300 bg-red-50" : "border-indigo-100 bg-indigo-50/50"
            }`}>
              <label className="flex items-start gap-3 cursor-pointer">
                <input type="checkbox" name="agreeToTerms" checked={formData.agreeToTerms}
                  onChange={handleChange}
                  className="w-5 h-5 mt-0.5 text-indigo-600 border-2 border-gray-300 rounded focus:ring-2 focus:ring-indigo-500 cursor-pointer shrink-0" />
                <span className="text-sm text-gray-700 leading-relaxed">
                  {t("auth.register.agreePrefix")}{" "}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setLegalModal("privacy");
                    }}
                    className="text-indigo-600 hover:text-indigo-800 underline font-semibold cursor-pointer"
                  >
                    {t("common.privacyPolicy")}
                  </button>
                  {" "}{t("common.and")}{" "}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setLegalModal("terms");
                    }}
                    className="text-indigo-600 hover:text-indigo-800 underline font-semibold cursor-pointer"
                  >
                    {t("common.termsOfService")}
                  </button>
                  {" "}<span className="text-red-500">*</span>
                </span>
              </label>
              <InputError msg={errors.agreeToTerms} />
            </div>

            {/* Submit */}
            <button type="submit" disabled={loading}
              className="w-full bg-linear-to-r from-indigo-600 to-purple-600 text-white font-bold py-3.5 rounded-xl hover:from-indigo-700 hover:to-purple-700 focus:outline-none focus:ring-4 focus:ring-indigo-300 transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed shadow-lg flex items-center justify-center gap-2">
              {loading ? (
                <>
                  <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  {t("auth.register.checking")}
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {t("auth.register.createAccount")}
                </>
              )}
            </button>
          </form>

          <div className="mt-7 pt-6 border-t border-gray-100 text-center">
            <p className="text-gray-500 text-sm mb-3">{t("auth.register.alreadyHaveAccount")}</p>
            <Link to="/login"
              className="inline-flex items-center gap-2 text-indigo-600 hover:text-indigo-800 font-semibold text-sm transition-colors group">
              <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 17l-5-5m0 0l5-5m-5 5h12" />
              </svg>
              {t("auth.register.backToLogin")}
            </Link>
          </div>
        </div>
      </div>

      {/* ---------- Popups ---------- */}
      {stage === "screening" && (
        <RegistrationScreeningModal
          onComplete={handleScreeningComplete}
          onNotSuitable={handleNotSuitable}
          onCancel={backToForm}
        />
      )}

      {stage === "preskill" && (
        <RegistrationPreSkillModal
          onSubmit={handlePreSkillSubmit}
          submitting={submitting}
          error={submitError}
          onCancel={backToForm}
        />
      )}

      {/*{stage === "result" && <RegistrationResultModal tier={result?.tier} />}*/}
      {stage === "result" && <RegistrationResultModal result={result} />}

      {legalModal && (
        <LegalModal type={legalModal} onClose={() => setLegalModal(null)} />
      )}
    </div>
  );
}

/*import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
 
const InputError = ({ msg }) =>
  msg ? <p className="text-red-500 text-xs mt-1">⚠ {msg}</p> : null;
 
const USERNAME_PATTERN = /^[a-z0-9_]{3,30}$/;

const EyeOpen = () => (
  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
  </svg>
);

const EyeOff = () => (
  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
  </svg>
);

const ChevronDown = () => (
  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-gray-400">
    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
    </svg>
  </div>
);

const FieldIcon = ({ children }) => (
  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
    {children}
  </div>
);
 
export default function RegistrationPage() {
  const { register, loading, error, setError } = useAuth();
 
  const [formData, setFormData] = useState({
    username: "", email: "", password: "", confirmPassword: "",
    gender: "Prefer not to say", agreeToTerms: false,
  });
  const [errors, setErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [showCpw, setShowCpw] = useState(false);
 
  const validate = () => {
    const e = {};
 
    if (!USERNAME_PATTERN.test(formData.username))
      e.username = "3-30 characters: lowercase letters, numbers, underscores only";
 
    if (!formData.email.trim())
      e.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim()))
      e.email = "Enter a valid email address";
 
    if (!formData.password)
      e.password = "Password is required";
    else if (formData.password.length < 8)
      e.password = "At least 8 characters";
    else if (formData.password.length > 64)
      e.password = "At most 64 characters";
    else if (!/(?=.*[a-z])/.test(formData.password))
      e.password = "Must include a lowercase letter";
    else if (!/(?=.*[A-Z])/.test(formData.password))
      e.password = "Must include an uppercase letter";
    else if (!/(?=.*\d)/.test(formData.password))
      e.password = "Must include a number";
    else if (!/(?=.*[!@#$%^&*()_+=[\]{};':"\\|,.<>/?])/.test(formData.password))
      e.password = "Must include a symbol (e.g. !@#$%^&*)";
 
    if (formData.password !== formData.confirmPassword)
      e.confirmPassword = "Passwords do not match";
 
    if (!formData.agreeToTerms)
      e.agreeToTerms = "You must agree to the terms";
 
    setErrors(e);
    return Object.keys(e).length === 0;
  };
 
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const nextValue =
      name === "username" ? value.toLowerCase().replace(/\s+/g, "")
      : type === "checkbox" ? checked
      : value;
 
    setFormData((p) => ({ ...p, [name]: nextValue }));
    if (errors[name]) setErrors((p) => { const n = { ...p }; delete n[name]; return n; });
    if (error) setError(null);
  };
 
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    // useAuth.register() handles the API call and navigation on success
    // (gender and agreeToTerms stay local to the form submission flow).
    await register(formData);
  };
 
  const inputCls = (hasErr) =>
    `w-full pl-10 pr-4 py-3 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm ${
      hasErr ? "border-red-400 bg-red-50" : "border-gray-200 hover:border-gray-300"
    }`;
 
  const selectCls =
    "w-full pl-10 pr-8 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 hover:border-gray-300 transition-all appearance-none bg-white cursor-pointer text-sm";
 
  return (
    <div className="min-h-screen bg-linear-to-br from-indigo-600 via-purple-600 to-pink-500 flex items-center justify-center p-4 py-10">
      <div className="w-full max-w-2xl">
 
        {/* Header *}
        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/15 backdrop-blur-sm rounded-2xl mb-4 shadow-xl">
            <svg className="w-9 h-9 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8}
                d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-white mb-1">Create Your Account</h1>
          <p className="text-indigo-100">Join Empathy for Learning today</p>
        </div>
 
        {/* Card *}
        <div className="bg-white rounded-3xl shadow-2xl p-8 md:p-10">
 
          {/* ❌ API error banner *}
          {error && (
            <div className="mb-5 p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2">
              <svg className="w-5 h-5 text-red-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-red-700 text-sm font-medium">{error}</p>
            </div>
          )}
 
          <form onSubmit={handleSubmit} className="space-y-5">
 
            {/* Username *}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Username <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <FieldIcon>
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </FieldIcon>
                <input type="text" name="username" value={formData.username} onChange={handleChange}
                  placeholder="e.g. jane_doe22" className={inputCls(errors.username)} />
              </div>
              {errors.username ? (
                <InputError msg={errors.username} />
              ) : (
                <p className="text-xs text-gray-400 mt-1">This is what you'll use to log in.</p>
              )}
            </div>
 
            {/* Email *}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Email <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <FieldIcon>
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </FieldIcon>
                <input type="email" name="email" value={formData.email} onChange={handleChange}
                  placeholder="you@example.com" className={inputCls(errors.email)} />
              </div>
              <InputError msg={errors.email} />
            </div>
 
            {/* Passwords *}
            <div className="grid md:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <FieldIcon>
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </FieldIcon>
                  <input type={showPw ? "text" : "password"} name="password"
                    value={formData.password} onChange={handleChange} placeholder="e.g. MyPass123!"
                    className={`${inputCls(errors.password)} pr-12`} />
                  <button type="button" onClick={() => setShowPw(!showPw)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600">
                    {showPw ? <EyeOff /> : <EyeOpen />}
                  </button>
                </div>
                <InputError msg={errors.password} />
              </div>
 
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Confirm Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <FieldIcon>
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </FieldIcon>
                  <input type={showCpw ? "text" : "password"} name="confirmPassword"
                    value={formData.confirmPassword} onChange={handleChange} placeholder="Re-enter password"
                    className={`${inputCls(errors.confirmPassword)} pr-12`} />
                  <button type="button" onClick={() => setShowCpw(!showCpw)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600">
                    {showCpw ? <EyeOff /> : <EyeOpen />}
                  </button>
                </div>
                <InputError msg={errors.confirmPassword} />
              </div>
            </div>
 
            {/* Gender *}
            <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Sex
                </label>
                <div className="relative">
                  <FieldIcon>
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </FieldIcon>
                  <select name="gender" value={formData.gender} onChange={handleChange} className={selectCls}>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Non-binary">Non-binary</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                  <ChevronDown />
                </div>
            </div>
 
            {/* Terms *}
            <div className={`rounded-xl p-4 border-2 transition-colors ${
              errors.agreeToTerms ? "border-red-300 bg-red-50" : "border-indigo-100 bg-indigo-50/50"
            }`}>
              <label className="flex items-start gap-3 cursor-pointer">
                <input type="checkbox" name="agreeToTerms" checked={formData.agreeToTerms}
                  onChange={handleChange}
                  className="w-5 h-5 mt-0.5 text-indigo-600 border-2 border-gray-300 rounded focus:ring-2 focus:ring-indigo-500 cursor-pointer shrink-0" />
                <span className="text-sm text-gray-700 leading-relaxed">
                  I agree to the{" "}
                  <a href="#" className="text-indigo-600 hover:text-indigo-800 underline font-semibold">Privacy Policy</a>
                  {" "}and{" "}
                  <a href="#" className="text-indigo-600 hover:text-indigo-800 underline font-semibold">Terms of Service</a>
                  {" "}<span className="text-red-500">*</span>
                </span>
              </label>
              <InputError msg={errors.agreeToTerms} />
            </div>
 
            {/* Submit *}
            <button type="submit" disabled={loading}
              className="w-full bg-linear-to-r from-indigo-600 to-purple-600 text-white font-bold py-3.5 rounded-xl hover:from-indigo-700 hover:to-purple-700 focus:outline-none focus:ring-4 focus:ring-indigo-300 transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed shadow-lg flex items-center justify-center gap-2">
              {loading ? (
                <>
                  <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Creating Account...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Create Account
                </>
              )}
            </button>
          </form>
 
          <div className="mt-7 pt-6 border-t border-gray-100 text-center">
            <p className="text-gray-500 text-sm mb-3">Already have an account?</p>
            <Link to="/login"
              className="inline-flex items-center gap-2 text-indigo-600 hover:text-indigo-800 font-semibold text-sm transition-colors group">
              <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 17l-5-5m0 0l5-5m-5 5h12" />
              </svg>
              Back to Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}*/
