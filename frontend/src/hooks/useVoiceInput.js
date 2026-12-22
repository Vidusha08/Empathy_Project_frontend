//src/hooks/useVoiceInput.js
import { useCallback, useEffect, useRef, useState } from "react";
import {
  extractTranscriptFromResults,
  getSpeechRecognitionConstructor,
  getVoiceInputErrorMessage,
  mergeSpeechTranscript,
} from "../utils/voiceInput";

export function useVoiceInput({ value = "", onTranscriptChange, disabled = false }) {
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState("");
  const recognitionRef = useRef(null);
  const baseTextRef = useRef("");
  const isManualStopRef = useRef(false);
  const onTranscriptChangeRef = useRef(onTranscriptChange);

  useEffect(() => {
    onTranscriptChangeRef.current = onTranscriptChange;
  }, [onTranscriptChange]);

  const stopRecording = useCallback(() => {
    isManualStopRef.current = true;
    setIsRecording(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore errors if recognition has already stopped.
      }
    }
  }, []);

  const startRecording = useCallback(() => {
    if (disabled) return;

    const SpeechRecognition = getSpeechRecognitionConstructor();
    if (!SpeechRecognition) {
      setError("Voice input is not supported in this browser. Please try Chrome, Edge, or Safari.");
      return;
    }

    setError("");
    isManualStopRef.current = false;
    baseTextRef.current = value || "";

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = (typeof navigator !== "undefined" && navigator.language) || "en-US";

      recognition.onstart = () => {
        setIsRecording(true);
      };

      recognition.onresult = (event) => {
        const transcript = extractTranscriptFromResults(event?.results);
        const merged = mergeSpeechTranscript(baseTextRef.current, transcript);
        onTranscriptChangeRef.current?.(merged);
      };

      recognition.onerror = (event) => {
        const code = event?.error;
        if (code === "aborted" && isManualStopRef.current) {
          setIsRecording(false);
          return;
        }
        const message = getVoiceInputErrorMessage(code);
        if (message) setError(message);
        setIsRecording(false);
      };

      recognition.onend = () => {
        setIsRecording(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsRecording(false);
      setError("Unable to start voice recording. Please check microphone permissions and try again.");
    }
  }, [disabled, value]);

  const toggleRecording = useCallback(() => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  }, [isRecording, startRecording, stopRecording]);

  const clearError = useCallback(() => {
    setError("");
  }, []);

  useEffect(() => {
    if (disabled && recognitionRef.current) {
      isManualStopRef.current = true;
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore errors if recognition has already stopped.
      }
    }
  }, [disabled]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        isManualStopRef.current = true;
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors on unmount.
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  return {
    isRecording,
    error,
    isSupported: Boolean(getSpeechRecognitionConstructor()),
    startRecording,
    stopRecording,
    toggleRecording,
    clearError,
  };
}
