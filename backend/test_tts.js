const fs = require('fs');
const { exec } = require('child_process');
const path = require('path');

const tempDir = path.join(process.cwd(), 'temp', 'audio');
if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, {recursive: true});

const scriptPath = path.join(tempDir, 'test_tts_script.py');
const dataPath = path.join(tempDir, 'test_tts_data.json');
const outputPath = path.join(tempDir, 'test_tts_output.mp3');

const pythonScript = `
import sys
import json
from gtts import gTTS

def generate_audio(text, lang, save_path):
    try:
        tts = gTTS(text=text, lang=lang)
        tts.save(save_path)
        return {"success": True, "path": save_path}
    except Exception as e:
        return {"success": False, "error": str(e)}

if __name__ == "__main__":
    try:
        with open(sys.argv[2], "r", encoding="utf8") as f:
            data = json.loads(f.read())
        result = generate_audio(data["text"], data["lang"], sys.argv[1])
        print(json.dumps(result))
    except Exception as base_error:
        print(json.dumps({"success": False, "error": "FATAL: " + str(base_error)}))
`;

fs.writeFileSync(scriptPath, pythonScript);
fs.writeFileSync(dataPath, JSON.stringify({text: 'hello world', lang: 'en'}), 'utf8');

console.time('TTS Execution');
exec(`python "${scriptPath}" "${outputPath}" "${dataPath}"`, {timeout: 30000, encoding: 'utf8'}, (err, std, stderr) => {
    console.timeEnd('TTS Execution');
    if (err) {
        console.error('ERROR OCCURRED:');
        console.error(err.message);
        console.error('Killed:', err.killed);
        console.error('Signal:', err.signal);
        console.error('STDERR:', stderr);
    } else {
        console.log('SUCCESS:', std);
    }
});
