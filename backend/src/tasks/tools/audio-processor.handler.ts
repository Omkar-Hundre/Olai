import { TaskHandler, TaskContext, TaskResponse } from '../index';
import { logger } from '../../utils/logger';
import { exec } from 'child_process';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

/**
 * Audio Processor Handler
 * 
 * Handles STT (Speech-To-Text) and TTS (Text-To-Speech) using Python.
 * STT uses SpeechRecognition library.
 * TTS uses gTTS (Google Text-to-Speech) library.
 */
export class AudioProcessorHandler extends TaskHandler {
  readonly type = 'processing.audio-processor';

  async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
    const startTime = this.startTime();
    const settings = payload.settings || {};
    const action = settings.action || 'stt'; // 'stt' or 'tts'
    const tempDir = path.join(process.cwd(), 'temp', 'audio');

    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    try {
      if (action === 'stt') {
        return await this.handleSTT(payload, tempDir);
      } else if (action === 'tts') {
        return await this.handleTTS(payload, tempDir);
      } else {
        throw new Error(`Unknown action: ${action}`);
      }
    } catch (error: any) {
      logger.error(`[AudioProcessor] Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
        executionTime: this.endTime(startTime),
      };
    }
  }

  /**
   * Speech-To-Text: Convert audio file to text.
   */
  private async handleSTT(payload: any, tempDir: string): Promise<TaskResponse> {
    const files = payload.files || [];
    if (files.length === 0) {
      throw new Error('No audio files provided for transcription.');
    }

    const file = files[0];
    const originalExt = path.extname(file.name) || '.ogg'; // WhatsApp often sends .ogg
    const inputPath = path.join(tempDir, `input_${uuidv4()}${originalExt}`);
    const wavPath = path.join(tempDir, `input_${uuidv4()}.wav`);
    
    // Save base64 to temp file
    const buffer = Buffer.from(file.base64 || '', 'base64');
    fs.writeFileSync(inputPath, buffer);

    const pythonScript = `
import sys
import json
import speech_recognition as sr
from pydub import AudioSegment
import os

def transcribe_audio(file_path, wav_path):
    try:
        # Convert to WAV if it's not already
        if not file_path.endswith(".wav"):
            audio = AudioSegment.from_file(file_path)
            audio.export(wav_path, format="wav")
            process_path = wav_path
        else:
            process_path = file_path

        r = sr.Recognizer()
        with sr.AudioFile(process_path) as source:
            audio_data = r.record(source)
            text = r.recognize_google(audio_data)
            
        return {"success": True, "text": text}
    except sr.UnknownValueError:
        return {"success": False, "error": "Speech was unintelligible"}
    except sr.RequestError as e:
        return {"success": False, "error": f"Cloud Service error; {e}"}
    except Exception as e:
        return {"success": False, "error": str(e)}

if __name__ == "__main__":
    result = transcribe_audio(sys.argv[1], sys.argv[2])
    print(json.dumps(result))
`;

    const scriptPath = path.join(tempDir, `stt_${uuidv4()}.py`);
    fs.writeFileSync(scriptPath, pythonScript);

    try {
      const output = await new Promise<string>((resolve, reject) => {
        exec(`python "${scriptPath}" "${inputPath}" "${wavPath}"`, { timeout: 30000, encoding: 'utf8' }, (error, stdout, stderr) => {
           if (error) reject(error);
           else resolve(stdout);
        });
      });
      const result = JSON.parse(output);

      if (!result.success) throw new Error(result.error);

      return {
        success: true,
        text: result.text,
        data: {
          transcription: result.text
        }
      };
    } finally {
      if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
      if (fs.existsSync(wavPath)) fs.unlinkSync(wavPath);
      if (fs.existsSync(scriptPath)) fs.unlinkSync(scriptPath);
    }
  }

  /**
   * Text-To-Speech: Convert text to audio file.
   */
  private async handleTTS(payload: any, tempDir: string): Promise<TaskResponse> {
    const settings = payload.settings || {};
    const text = settings.text || payload.text || 'No text provided for conversion.';
    const lang = settings.language || 'en';
    const outputPath = path.join(tempDir, `output_${uuidv4()}.mp3`);

    const pythonScript = `
import sys
import json
from gtts import gTTS

def generate_audio(text, lang, save_path):
    try:
        # Truncate text to prevent massive payloads from crashing Google TTS or timing out
        if len(text) > 4000:
            text = text[:4000] + " ... [speech truncated due to length limits]"
        tts = gTTS(text=text, lang=lang)
        tts.save(save_path)
        return {"success": True, "path": save_path}
    except Exception as e:
        return {"success": False, "error": str(e)}

if __name__ == "__main__":
    with open(sys.argv[2], "r", encoding="utf8") as f:
        data = json.loads(f.read())
    result = generate_audio(data["text"], data["lang"], sys.argv[1])
    print(json.dumps(result))
`;

    const scriptPath = path.join(tempDir, `tts_${uuidv4()}.py`);
    const dataPath = path.join(tempDir, `tts_${uuidv4()}_data.json`);
    fs.writeFileSync(scriptPath, pythonScript);

    const inputData = JSON.stringify({ text, lang });
    fs.writeFileSync(dataPath, inputData, 'utf8');

    try {
      const output = await new Promise<string>((resolve, reject) => {
        exec(`python "${scriptPath}" "${outputPath}" "${dataPath}"`, { 
          timeout: 30000,
          encoding: 'utf8' 
        }, (error, stdout, stderr) => {
           if (error) {
              if (stderr) console.error('[AudioProcessor TTS] error stderr:', stderr);
              reject(error);
           }
           else resolve(stdout);
        });
      });
      const result = JSON.parse(output);

      if (!result.success) throw new Error(result.error);

      const fileBuffer = fs.readFileSync(outputPath);
      const fileName = `speech_${uuidv4().substring(0, 8)}.mp3`;
      const relativePath = path.join('audio', fileName);
      const publicUrl = `/api/static/${relativePath.replace(/\\/g, '/')}`;
      const finalPath = path.join(process.cwd(), 'temp', relativePath);

      if (!fs.existsSync(path.dirname(finalPath))) {
        fs.mkdirSync(path.dirname(finalPath), { recursive: true });
      }
      fs.copyFileSync(outputPath, finalPath);

      return {
        success: true,
        text: `Successfully converted text to speech.`,
        data: {
          fileName,
          format: 'audio',
          length: fileBuffer.length,
          url: publicUrl,
          filePath: finalPath
        },
        files: [{
          name: fileName,
          type: 'audio/mpeg',
          base64: fileBuffer.toString('base64'),
          size: fileBuffer.length,
          url: publicUrl,
          filePath: finalPath
        }]
      };
    } finally {
      try {
        if (fs.existsSync(scriptPath)) fs.unlinkSync(scriptPath);
      } catch (e: any) {
        logger.warn(`Failed to unlink temp script: ${e.message}`);
      }
      try {
        if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
      } catch (e: any) {
        logger.warn(`Failed to unlink temp audio file: ${e.message}`);
      }
      try {
        if (fs.existsSync(dataPath)) fs.unlinkSync(dataPath);
      } catch (e: any) {
        logger.warn(`Failed to unlink temp data file: ${e.message}`);
      }
    }
  }
}
