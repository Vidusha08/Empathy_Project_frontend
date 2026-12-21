import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, X } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { updateProfile } from "../../api/authApi";

const MAX_IMAGE_SIZE = 1024 * 1024;
const GENDERS = ["Female", "Male", "Prefer not to say"];
const AGE_GROUPS = [
  "Below 16 years",
  "16-18 years",
  "19-21 years",
  "22-25 years",
  "26+ years",
];

export default function EditProfileModal({ user, onClose }) {
  const updateUser = useAuthStore((state) => state.updateUser);
  const fileInputRef = useRef(null);
  const isStudent = (user?.role || "student") === "student";
  const username = user?.username ?? "";
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [gender, setGender] = useState(
    GENDERS.includes(user?.gender) ? user.gender : "Prefer not to say"
  );
  const [ageGroup, setAgeGroup] = useState(
    AGE_GROUPS.includes(user?.age_group) ? user.age_group : ""
  );
  const [profileImage, setProfileImage] = useState(user?.profileImage ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleImageChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Choose an image file.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setError("Choose an image smaller than 1 MB.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setProfileImage(reader.result);
        setError("");
        setSaved(false);
      }
    };
    reader.onerror = () => setError("The image could not be read. Please try another file.");
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setError("Please provide a valid email address.");
      return;
    }

    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const payload = { email: cleanEmail };
      if (cleanName) {
        payload.name = cleanName;
      }
      if (isStudent) {
        payload.gender = gender;
        if (ageGroup) {
          payload.age_group = ageGroup;
        }
      }
      const data = await updateProfile(payload);
      const serverUser = data?.user || {};
      updateUser({ ...serverUser, profileImage });
      setName(serverUser.name ?? cleanName);
      setEmail(serverUser.email ?? cleanEmail);
      if (serverUser.gender) setGender(serverUser.gender);
      if (serverUser.age_group) setAgeGroup(serverUser.age_group);
      setSaved(true);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "Could not save profile changes.");
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-gray-900/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-profile-title"
        className="app-modal w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl shadow-2xl"
      >
        <div
          className="flex items-start justify-between border-b px-6 py-5"
          style={{
            background: "color-mix(in srgb, var(--app-accent, #9333ea) 8%, #ffffff)",
            borderColor: "color-mix(in srgb, var(--app-accent, #9333ea) 20%, #e5e7eb)",
          }}
        >
          <div>
            <h2 id="edit-profile-title" className="text-xl font-bold" style={{ color: "var(--app-text, #1f2937)" }}>Edit profile</h2>
            <p className="mt-1 text-sm text-gray-500">Update your account details. Profile photo is stored locally on this device.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit profile"
            className="rounded-lg p-2 text-gray-500 hover:bg-white/80 hover:text-[var(--app-accent)] transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 px-6 py-5">
          <div className="flex items-center gap-4">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full"
              style={{
                background: "var(--app-accent-subtle, rgba(147, 51, 234, 0.14))",
                color: "var(--app-accent, #9333ea)",
              }}
            >
              {profileImage
                ? <img src={profileImage} alt="Profile preview" className="h-full w-full object-cover" />
                : <span className="text-xl font-semibold">{username.trim().charAt(0).toUpperCase() || "?"}</span>}
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="sr-only"
                aria-label="Choose profile image"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                <Camera size={16} /> Change photo
              </button>
              <p className="mt-1.5 text-xs text-gray-500">Local-only on this device (images up to 1 MB)</p>
            </div>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-gray-700">Username</span>
            <input
              type="text"
              value={username}
              readOnly
              disabled
              autoComplete="username"
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-500 outline-none cursor-not-allowed"
            />
            <span className="mt-1 block text-xs text-gray-400">Username cannot be changed.</span>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-gray-700">Name</span>
            <input
              type="text"
              value={name}
              onChange={(event) => { setName(event.target.value); setSaved(false); }}
              placeholder="Your display name"
              autoComplete="name"
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-gray-700">Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => { setEmail(event.target.value); setSaved(false); }}
              required
              autoComplete="email"
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </label>

          {isStudent && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-gray-700">Gender</span>
                <select
                  value={gender}
                  onChange={(event) => { setGender(event.target.value); setSaved(false); }}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                >
                  {GENDERS.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-gray-700">Age group</span>
                <select
                  value={ageGroup}
                  onChange={(event) => { setAgeGroup(event.target.value); setSaved(false); }}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="">Select age group</option>
                  {AGE_GROUPS.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </label>
            </div>
          )}

          {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
          {saved && (
            <p role="status" className="text-sm font-medium text-green-700">
              Profile updated.
            </p>
          )}

          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="primary-btn rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save profile"}
            </button>
          </div>
        </form>
      </section>
    </div>,
    document.body
  );
}
