//src/utils/voiceInput.js

export function getSpeechRecognitionConstructor(
  win = typeof window !== "undefined" ? window : null,
) {
  if (!win) return null;
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function mergeSpeechTranscript(baseText = "", speechText = "") {
  const prefix = typeof baseText === "string" ? baseText : "";
  const transcript = typeof speechText === "string" ? speechText.trimStart() : "";
  if (!transcript) return prefix;
  if (!prefix) return transcript;
  const needsSpace = !/\s$/.test(prefix);
  return `${prefix}${needsSpace ? " " : ""}${transcript}`;
}

export function extractTranscriptFromResults(results) {
  if (!results || typeof results.length !== "number") return "";
  let combined = "";
  for (let i = 0; i < results.length; i += 1) {
    const chunk = results[i]?.[0]?.transcript;
    if (typeof chunk === "string") {
      combined += chunk;
    }
  }
  return combined.trimStart();
}

export function getVoiceInputErrorMessage(errorCode) {
  switch (errorCode) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was denied. Please allow microphone access in your browser settings.";
    case "no-speech":
      return "No speech was detected. Please try speaking again.";
    case "audio-capture":
      return "No microphone was found. Please check your audio input device.";
    case "network":
      return "Voice recognition failed due to a network error. Please try again.";
    case "aborted":
      return "";
    default:
      return "Voice input encountered an error. Please try again.";
  }
}
