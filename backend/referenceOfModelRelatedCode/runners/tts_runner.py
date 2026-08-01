"""
OLAI TTS Runner (Text-to-Speech)
=================================
Uses edge-tts (free, no model download needed) or bark (local neural TTS).

Input JSON:
  { "text": "Hello world", "voice": "en-US-AriaNeural", "output_file": "/path/to/output.mp3", "engine": "edge-tts" }

Output JSON:
  { "output_file": "/path/to/output.mp3", "duration_seconds": 2.5 }
"""
import sys
import json
import os
import asyncio
import time

async def run_edge_tts(text, voice, output_file):
    import edge_tts
    communicate = edge_tts.Communicate(text, voice)
    await communicate.save(output_file)

def run_bark(text, output_file):
    from bark import SAMPLE_RATE, generate_audio, preload_models
    import scipy.io.wavfile as wavfile
    import numpy as np

    preload_models()
    audio_array = generate_audio(text)

    # Ensure output is wav
    if not output_file.endswith('.wav'):
        output_file = output_file.rsplit('.', 1)[0] + '.wav'

    wavfile.write(output_file, SAMPLE_RATE, audio_array)
    return output_file

def main():
    input_data = json.loads(sys.stdin.read())
    text = input_data.get("text", "")
    voice = input_data.get("voice", "en-US-AriaNeural")
    output_file = input_data.get("output_file", "output.mp3")
    engine = input_data.get("engine", "edge-tts")

    if not text:
        print(json.dumps({"error": "No text provided"}))
        sys.exit(1)

    try:
        start = time.time()

        if engine == "bark":
            output_file = run_bark(text, output_file)
        else:
            asyncio.run(run_edge_tts(text, voice, output_file))

        elapsed = time.time() - start

        output = {
            "output_file": os.path.abspath(output_file),
            "duration_seconds": round(elapsed, 2),
            "engine": engine,
            "backend": "tts"
        }

        print(json.dumps(output))

    except Exception as e:
        print(json.dumps({"error": str(e), "type": type(e).__name__}))
        sys.exit(1)

if __name__ == "__main__":
    main()
