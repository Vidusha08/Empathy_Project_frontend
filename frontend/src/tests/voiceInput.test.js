import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  extractTranscriptFromResults,
  getSpeechRecognitionConstructor,
  getVoiceInputErrorMessage,
  mergeSpeechTranscript,
} from "../utils/voiceInput.js";

test("getSpeechRecognitionConstructor detects standard, webkit, and unsupported browsers", () => {
  class FakeSpeechRecognition {}
  class FakeWebkitSpeechRecognition {}

  assert.equal(
    getSpeechRecognitionConstructor({ SpeechRecognition: FakeSpeechRecognition }),
    FakeSpeechRecognition,
  );
  assert.equal(
    getSpeechRecognitionConstructor({ webkitSpeechRecognition: FakeWebkitSpeechRecognition }),
    FakeWebkitSpeechRecognition,
  );
  assert.equal(getSpeechRecognitionConstructor({}), null);
  assert.equal(getSpeechRecognitionConstructor(null), null);
});

test("mergeSpeechTranscript appends recognized speech cleanly to existing input", () => {
  assert.equal(mergeSpeechTranscript("", "hello empathy guru"), "hello empathy guru");
  assert.equal(mergeSpeechTranscript("I feel", "overwhelmed today"), "I feel overwhelmed today");
  assert.equal(mergeSpeechTranscript("I feel ", "overwhelmed today"), "I feel overwhelmed today");
  assert.equal(mergeSpeechTranscript("I feel", "   "), "I feel");
});

test("extractTranscriptFromResults combines final and interim speech results", () => {
  const results = [
    { 0: { transcript: "Hello " }, isFinal: true },
    { 0: { transcript: "EmpathyGuru" }, isFinal: false },
  ];
  assert.equal(extractTranscriptFromResults(results), "Hello EmpathyGuru");
  assert.equal(extractTranscriptFromResults(null), "");
});

test("getVoiceInputErrorMessage maps permission, device, network, and aborted errors", () => {
  assert.match(getVoiceInputErrorMessage("not-allowed"), /permission was denied/i);
  assert.match(getVoiceInputErrorMessage("service-not-allowed"), /permission was denied/i);
  assert.match(getVoiceInputErrorMessage("no-speech"), /no speech was detected/i);
  assert.match(getVoiceInputErrorMessage("audio-capture"), /no microphone was found/i);
  assert.match(getVoiceInputErrorMessage("network"), /network error/i);
  assert.equal(getVoiceInputErrorMessage("aborted"), "");
  assert.match(getVoiceInputErrorMessage("unknown"), /error/i);
});

test("ChatPage removes attachment icon and wires microphone voice input", () => {
  const chatPageSource = fs.readFileSync(
    path.resolve("src/pages/ChatPage.jsx"),
    "utf8",
  );
  const chatCssSource = fs.readFileSync(
    path.resolve("src/pages/ChatPages.css"),
    "utf8",
  );

  assert.equal(chatPageSource.includes("Paperclip"), false);
  assert.equal(chatPageSource.includes("chat-input-row__attach"), false);
  assert.equal(chatCssSource.includes("chat-input-row__attach"), false);

  assert.equal(chatPageSource.includes("useVoiceInput"), true);
  assert.equal(chatPageSource.includes("chat-input-row__mic"), true);
  assert.equal(chatPageSource.includes("onClick={toggleRecording}"), true);
});
