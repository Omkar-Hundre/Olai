/**
 * Audio Processor - Config Panel
 * 
 * Single-tab design for both STT and TTS.
 * Compact and modern UI with action-specific fields.
 * Includes audio playback for results.
 */

import { useState, ChangeEvent } from 'react';
import {
  Mic,
  Settings,
  Upload,
  Download,
  Trash2,
  Languages,
  MessageSquare,
  Play,
  Pause
} from 'lucide-react';
import { MediaFile } from '@/components/workflow/WorkflowNode';

interface ConfigPanelProps {
  node: { id: string; data: any };
  nodeSettings: Record<string, any>;
  onSettingChange: (key: string, value: any) => void;
  theme: string;
}

const AudioConfigPanel = ({
  node,
  nodeSettings,
  onSettingChange,
  theme,
}: ConfigPanelProps) => {

  const [isPlaying, setIsPlaying] = useState(false);

  const action = nodeSettings.action || 'stt';
  const language = nodeSettings.language || 'en';
  const attachedFiles = nodeSettings.attachedFiles || [];
  const text = nodeSettings.text || '';

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;


    try {
      const newFiles: MediaFile[] = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const reader = new FileReader();
        const base64 = await new Promise<string>((resolve) => {
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(f);
        });

        newFiles.push({
          name: f.name,
          type: 'audio',
          size: f.size,
          base64: base64.split(',')[1],
          lastModified: f.lastModified
        });
      }
      onSettingChange('attachedFiles', [...attachedFiles, ...newFiles]);
    } catch (err) {
      console.error('File upload failed', err);
    } finally {

    }
  };

  const removeFile = (index: number) => {
    const updated = [...attachedFiles];
    updated.splice(index, 1);
    onSettingChange('attachedFiles', updated);
  };

  const output = node.data.output;

  return (
    <div className="space-y-4">
      {/* Action Selection — Dropdown */}
      <div className="space-y-1.5 focus-within:opacity-100 opacity-90 transition-opacity">
        <label className="text-[10px] uppercase tracking-wider font-semibold opacity-60 flex items-center gap-2">
          <Settings className="w-3 h-3" />
          Mode
        </label>
        <select
          value={action}
          onChange={(e) => onSettingChange('action', e.target.value)}
          className={`w-full px-3 py-1.5 rounded-md border text-xs focus:outline-none transition-colors ${theme === 'light'
              ? 'bg-white border-gray-200 focus:border-blue-400'
              : 'bg-black/40 border-white/10 focus:border-blue-500/50'
            }`}
        >
          <option value="stt">🎙️ Speech to Text (STT)</option>
          <option value="tts">🔊 Text to Speech (TTS)</option>
        </select>
      </div>

      <div className={`p-4 rounded-xl border ${theme === 'light' ? 'bg-gray-50 border-gray-200' : 'bg-black/20 border-white/10'
        }`}>
        <div className="space-y-4">
          {/* Common - Language */}
          <div className="space-y-1.5 focus-within:opacity-100 opacity-90 transition-opacity">
            <label className="text-[10px] uppercase tracking-wider font-semibold opacity-60 flex items-center gap-2">
              <Languages className="w-3 h-3" />
              Language
            </label>
            <select
              value={language}
              onChange={(e) => onSettingChange('language', e.target.value)}
              className={`w-full px-3 py-1.5 rounded-md border text-xs focus:outline-none transition-colors ${theme === 'light'
                  ? 'bg-white border-gray-200 focus:border-blue-400'
                  : 'bg-black/40 border-white/10 focus:border-blue-500/50'
                }`}
            >
              <option value="en">English</option>
              <option value="hi">Hindi</option>
              <option value="es">Spanish</option>
              <option value="fr">French</option>
              <option value="de">German</option>
            </select>
          </div>

          {action === 'stt' ? (
            <div className="space-y-4 pt-2 border-t border-white/5">
              <div className="flex items-center justify-between">
                <label className="text-[10px] uppercase tracking-wider font-semibold opacity-60 flex items-center gap-2">
                  <Upload className="w-3 h-3" />
                  Input Audio
                </label>
              </div>

              <div className="relative group">
                <input
                  type="file"
                  id="audio-upload"
                  accept="audio/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <label
                  htmlFor="audio-upload"
                  className={`w-full h-24 flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-lg cursor-pointer transition-all duration-200 ${theme === 'light'
                      ? 'border-gray-300 hover:border-blue-400 text-gray-500 hover:bg-gray-100'
                      : 'border-white/10 hover:border-blue-500/50 text-gray-400 hover:bg-blue-500/5'
                    }`}
                >
                  <div className="p-2 rounded-full bg-blue-500/10 text-blue-400 group-hover:scale-110 transition-transform">
                    <Mic className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-medium">Click to upload audio file</span>
                </label>
              </div>

              {attachedFiles.length > 0 && (
                <div className="space-y-2">
                  {attachedFiles.map((file: MediaFile, idx: number) => (
                    <div key={idx} className={`flex items-center justify-between p-2 rounded-md ${theme === 'light' ? 'bg-white border border-gray-100' : 'bg-white/5 border border-white/5'
                      }`}>
                      <div className="flex items-center gap-2 overflow-hidden">
                        <Mic className="w-3 h-3 text-blue-400 flex-shrink-0" />
                        <span className="text-[10px] font-medium truncate opacity-80">{file.name}</span>
                      </div>
                      <button onClick={() => removeFile(idx)} className="text-gray-500 hover:text-red-400 transition-colors">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 pt-2 border-t border-white/5">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-wider font-semibold opacity-60 flex items-center gap-2">
                  <MessageSquare className="w-3 h-3" />
                  Text to Speak
                </label>
                <textarea
                  value={text}
                  onChange={(e) => onSettingChange('text', e.target.value)}
                  rows={5}
                  placeholder="Enter the text you want to convert into speech..."
                  className={`w-full px-3 py-2 rounded-md border text-xs resize-none focus:outline-none transition-colors ${theme === 'light'
                      ? 'bg-white border-gray-200 focus:border-purple-400'
                      : 'bg-black/40 border-white/10 focus:border-purple-500/50 text-purple-100/90'
                    }`}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Output Console */}
      {output && (
        <div className={`p-4 rounded-xl border ${theme === 'light' ? 'bg-green-50/50 border-green-200' : 'bg-green-500/5 border-green-500/20'
          }`}>
          <div className="flex items-center justify-between mb-3">
            <label className="text-[10px] uppercase tracking-wider font-semibold text-green-500/80 flex items-center gap-2">
              <Settings className="w-3 h-3 text-green-500" />
              Runtime Result
            </label>
            {action === 'tts' && output.files?.[0] && (
              <a
                href={`data:audio/mpeg;base64,${output.files[0].base64}`}
                download={output.files[0].name}
                className="flex items-center gap-1 text-[10px] font-bold text-green-500 bg-green-500/10 px-2 py-1 rounded hover:bg-green-500/20 transition-all"
              >
                <Download className="w-3 h-3" />
                Download Audio
              </a>
            )}
          </div>

          <div className="space-y-3">
            {/* Audio Preview for TTS Result */}
            {action === 'tts' && output.files?.[0] && (
              <div className={`flex items-center gap-3 p-2 rounded-lg border ${theme === 'light' ? 'bg-white border-green-100' : 'bg-black/40 border-green-500/20'
              }`}>
                <button 
                  onClick={() => {
                    const audio = document.getElementById('tts-audio-player') as HTMLAudioElement;
                    if (isPlaying) {
                      audio.pause();
                    } else {
                      audio.play();
                    }
                    setIsPlaying(!isPlaying);
                  }}
                  className="p-2 rounded-full bg-green-500/10 text-green-400 hover:bg-green-500/20 transition-colors"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <div className="flex-1">
                  <div className="w-full h-1 bg-green-500/10 rounded-full overflow-hidden">
                    <div className={`h-full bg-green-500 transition-all duration-300 ${isPlaying ? 'w-full' : 'w-0'}`} />
                  </div>
                  <audio 
                    id="tts-audio-player" 
                    src={`data:audio/mpeg;base64,${output.files[0].base64}`}
                    onEnded={() => setIsPlaying(false)}
                    className="hidden"
                  />
                  <p className="text-[9px] opacity-60 mt-1 font-medium select-none">Generated Speech Result</p>
                </div>
              </div>
            )}

            <div className={`text-[11px] leading-relaxed font-mono ${theme === 'light' ? 'text-green-800' : 'text-green-300'
              }`}>
              {action === 'stt' ? (
                <div className={`p-3 rounded-lg border whitespace-pre-wrap max-h-[200px] overflow-y-auto custom-scrollbar ${
                    theme === 'light' ? 'bg-white border-green-100' : 'bg-black/40 border-green-500/10'
                  }`}>
                  {output.text || 'No speech detected in audio.'}
                </div>
              ) : (
                <p className="opacity-80 px-1 italic">
                  {output.text || 'Audio successfully generated.'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AudioConfigPanel;
