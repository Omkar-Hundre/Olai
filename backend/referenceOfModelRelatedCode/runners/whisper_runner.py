"""
OLAI Whisper Runner (Audio Transcription)
==========================================
Input JSON:
  { "model_path": "/path/to/whisper-model", "audio_file": "/path/to/audio.wav", "language": "en" }

Output JSON:
  { "text": "transcribed text", "segments": [...], "language": "en" }
"""
import sys
import json
import os
import time

def main():
    input_data = json.loads(sys.stdin.read())
    model_name = input_data.get("model_name", "base")
    audio_file = input_data.get("audio_file", "")
    language = input_data.get("language", None)

    if not audio_file or not os.path.exists(audio_file):
        print(json.dumps({"error": f"Audio file not found: {audio_file}"}))
        sys.exit(1)

    try:
        import whisper

        start = time.time()

        print(f"Loading whisper model: {model_name}", file=sys.stderr)
        model = whisper.load_model(model_name)

        options = {}
        if language:
            options["language"] = language

        print(f"Transcribing: {audio_file}", file=sys.stderr)
        result = model.transcribe(audio_file, **options)

        elapsed = time.time() - start

        output = {
            "text": result["text"].strip(),
            "segments": [
                {
                    "start": seg["start"],
                    "end": seg["end"],
                    "text": seg["text"].strip()
                }
                for seg in result.get("segments", [])
            ],
            "language": result.get("language", language or "unknown"),
            "duration_seconds": round(elapsed, 2),
            "backend": "whisper"
        }

        print(json.dumps(output))

    except Exception as e:
        print(json.dumps({"error": str(e), "type": type(e).__name__}))
        sys.exit(1)

if __name__ == "__main__":
    main()
