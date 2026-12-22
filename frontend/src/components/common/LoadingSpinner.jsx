import { useTranslation } from "react-i18next";
import "./LoadingSpinner.css";

export default function LoadingSpinner({ label, compact = false }) {
	const { t } = useTranslation();
	const displayLabel = label ?? t("common.loading");
	return (
		<span className={`loading-spinner ${compact ? "loading-spinner--compact" : ""}`} role="status" aria-label={displayLabel}>
			<span className="loading-spinner__ring" aria-hidden="true" />
			<span className="loading-spinner__label">{displayLabel}</span>
		</span>
	);
}
