export function isSafetyBlocked(status) {
  if (!status || typeof status !== "object") return false;
  return Boolean(
    status.access_restricted
    || status.restriction_active
    || status.screening_required
    || status.authorisation_status === "pending"
  );
}

export function getSafetyGateMode(status) {
  if (!isSafetyBlocked(status)) return null;
  if (status.restriction_active) return "restricted";
  if (status.screening_required) return "screening";
  return "pending_authorisation";
}
