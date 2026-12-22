/*export default function AssessmentPage() {
  return <div className="p-4">Assessment Page</div>;
}*/
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { MessageSquare, CheckCircle2, Brain, Lightbulb, ShieldCheck } from "lucide-react";
import LanguageSelector from "../components/common/LanguageSelector";
import "./PublicPages.css";
 
const seekPrinciples = [
  {
    key: "selfAwareness",
    icon: Brain,
    color: "bg-indigo-50 text-indigo-600 border-indigo-100",
  },
  {
    key: "empathy",
    icon: MessageSquare,
    color: "bg-pink-50 text-pink-600 border-pink-100",
  },
  {
    key: "ethics",
    icon: ShieldCheck,
    color: "bg-green-50 text-green-600 border-green-100",
  },
  {
    key: "kindness",
    icon: Lightbulb,
    color: "bg-yellow-50 text-yellow-600 border-yellow-100",
  },
];
 
export default function AssessmentPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const expectItems = t("assessment.expectItems", { returnObjects: true }) || [];
 
  return (
    <div className="public-page assessment-page min-h-screen bg-gray-50 overflow-y-auto p-6">
      <div className="max-w-2xl mx-auto">
        <div className="flex justify-end mb-3">
          <LanguageSelector variant="public" />
        </div>
 
        {/* Hero card */}
        <div className="assessment-hero bg-gradient-to-br from-[#1a237e] to-[#3949ab] rounded-3xl p-8 text-white mb-6 relative overflow-hidden">
          <div className="absolute -right-6 -top-6 w-36 h-36 rounded-full bg-white/5" />
          <div className="absolute right-4 bottom-0 w-24 h-24 rounded-full bg-white/5" />
          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 bg-white/15 rounded-full px-3 py-1 mb-4">
              <CheckCircle2 size={14} />
              <span className="text-xs font-medium">{t("assessment.badge")}</span>
            </div>
            <h1 className="text-2xl font-bold mb-2 leading-snug">
              {t("assessment.welcomeTitle")}
            </h1>
            <p className="text-white/75 text-sm leading-relaxed">
              {t("assessment.welcomeSubtitle")}
            </p>
          </div>
        </div>
 
        {/* SEEK principles */}
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3 px-1">
          {t("assessment.guidedBy")}
        </h2>
        <div className="grid grid-cols-2 gap-3 mb-6">
          {seekPrinciples.map(({ key, icon: Icon, color }) => (
            <div
              key={key}
              className={`bg-white border rounded-2xl p-4 flex flex-col gap-2 shadow-sm ${color.split(" ").find(c => c.startsWith("border"))}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${color.split(" ").slice(0, 2).join(" ")}`}>
                <Icon size={17} />
              </div>
              <p className="font-semibold text-gray-800 text-sm">{t(`assessment.principles.${key}.label`)}</p>
              <p className="text-xs text-gray-400 leading-relaxed">{t(`assessment.principles.${key}.desc`)}</p>
            </div>
          ))}
        </div>
 
        {/* What to expect */}
        <div className="bg-white border border-gray-100 rounded-2xl p-5 mb-6 shadow-sm">
          <h3 className="font-semibold text-gray-700 text-sm mb-3">
            {t("assessment.whatToExpect")}
          </h3>
          <ul className="space-y-2.5">
            {expectItems.map((item, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm text-gray-500">
                <span className="mt-0.5 w-4 h-4 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center flex-shrink-0 text-[10px] font-bold">
                  {i + 1}
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
 
        {/* CTA */}
        <button
          onClick={() => navigate("/chat")}
          className="w-full flex items-center justify-center gap-2.5 bg-[#1a237e] hover:bg-[#283593] active:scale-[0.98] text-white font-semibold py-4 rounded-2xl transition-all shadow-lg text-base"
        >
          <MessageSquare size={18} />
          {t("assessment.startChatting")}
        </button>
 
        <p className="text-center text-xs text-gray-400 mt-3">
          {t("assessment.privacyNote")}
        </p>
      </div>
    </div>
  );
}