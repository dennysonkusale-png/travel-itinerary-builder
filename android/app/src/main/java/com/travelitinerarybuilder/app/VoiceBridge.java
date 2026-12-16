package com.travelitinerarybuilder.app;

import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.webkit.JavascriptInterface;

import java.util.ArrayList;
import java.util.Locale;

/**
 * Hands-free input for the assistant. A WebView has no Web Speech API, so the
 * page calls window.TIBNativeVoice.start() and the result is handed back through
 * window.TIBVoiceResult(text).
 */
public class VoiceBridge {

    private final MainActivity activity;
    private SpeechRecognizer recognizer;

    VoiceBridge(MainActivity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public void start() {
        activity.runOnUiThread(() -> {
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.M &&
                    activity.checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)
                            != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                activity.requestAudioPermission();
                return;
            }
            if (!SpeechRecognizer.isRecognitionAvailable(activity)) {
                activity.emitVoiceError("No speech recognition on this device — type instead.");
                return;
            }
            if (recognizer == null) {
                recognizer = SpeechRecognizer.createSpeechRecognizer(activity);
                recognizer.setRecognitionListener(new RecognitionListener() {
                    @Override public void onReadyForSpeech(Bundle params) {}
                    @Override public void onBeginningOfSpeech() {}
                    @Override public void onRmsChanged(float rmsdB) {}
                    @Override public void onBufferReceived(byte[] buffer) {}
                    @Override public void onEndOfSpeech() {}
                    @Override public void onPartialResults(Bundle partialResults) {}
                    @Override public void onEvent(int eventType, Bundle params) {}

                    @Override
                    public void onError(int error) {
                        activity.emitVoiceError(messageFor(error));
                    }

                    @Override
                    public void onResults(Bundle results) {
                        ArrayList<String> matches =
                                results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        String text = (matches != null && !matches.isEmpty()) ? matches.get(0) : "";
                        if (text.isEmpty()) {
                            activity.emitVoiceError("I did not catch that — try again.");
                        } else {
                            activity.emitVoice(text);
                        }
                    }
                });
            }
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault().toString());
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak what to add…");
            try {
                recognizer.startListening(intent);
            } catch (Exception e) {
                activity.emitVoiceError("Could not start the microphone: " + e.getMessage());
            }
        });
    }

    @JavascriptInterface
    public void stop() {
        activity.runOnUiThread(() -> {
            if (recognizer != null) {
                try { recognizer.stopListening(); } catch (Exception ignored) {}
            }
        });
    }

    void destroy() {
        if (recognizer != null) {
            try { recognizer.destroy(); } catch (Exception ignored) {}
            recognizer = null;
        }
    }

    private static String messageFor(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_NO_MATCH:
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                return "I did not catch that — try again.";
            case SpeechRecognizer.ERROR_AUDIO:
                return "The microphone could not be read.";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "Microphone permission was denied. Allow it in the app settings.";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                return "Speech recognition needs a network connection on this device.";
            default:
                return "Could not hear that — try again, or type instead.";
        }
    }
}
