import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic, MicOff, Paperclip, X, Image as ImageIcon,
  FileText, Wand2, Plus, Sparkles, CheckCircle2,
  ChevronRight, Upload, Info
} from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';
import { NODE_REGISTRY } from '@/config/nodeRegistry';
import { api } from '@/lib/axios';
import { ProjectStudio } from '../project/ProjectStudio';

interface ProjectCreationViewProps {
  onBack: () => void;
  initialProject?: any;
}

type ViewState = 'input' | 'analyzing' | 'mcq' | 'generating' | 'result';

interface MCQ {
  id: string;
  question: string;
  options: string[];
  allowCustom: boolean;
  requiredNode?: string;
}

export const ProjectCreationView = ({ onBack, initialProject }: ProjectCreationViewProps) => {
  const { theme } = useThemeStore();
  const [viewState, setViewState] = useState<ViewState>('input');
  const [input, setInput] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  // MCQ State
  const [questions, setQuestions] = useState<MCQ[]>([]);
  const [answers, setAnswers] = useState<Record<string, { value: string, file?: File }>>({});

  // Result State
  const [generatedProject, setGeneratedProject] = useState<any>(null);

  // Speech Recognition
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (initialProject) {
      setGeneratedProject(initialProject);
      setViewState('result');
    }
  }, [initialProject]);

  useEffect(() => {
    if (typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInput(prev => prev + ' ' + transcript);
      };
      recognitionRef.current.onerror = () => setIsRecording(false);
      recognitionRef.current.onend = () => setIsRecording(false);
    }
  }, []);

  const toggleRecording = () => {
    if (isRecording) recognitionRef.current?.stop();
    else { setIsRecording(true); recognitionRef.current?.start(); }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) setFiles(prev => [...prev, ...Array.from(e.target.files!)]);
  };

  const removeFile = (index: number) => setFiles(prev => prev.filter((_, i) => i !== index));

  const handleStartAnalysis = async () => {
    if (!input.trim() && files.length === 0) return;
    setViewState('analyzing');

    try {
      const response = await api.post('/api/projects/analyze', {
        prompt: input,
        nodeRegistry: NODE_REGISTRY
      });

      if (response.data.questions?.length > 0) {
        setQuestions(response.data.questions);
        setViewState('mcq');
      } else {
        handleFinalGeneration({});
      }
    } catch (error) {
      console.error('Analysis failed:', error);
      setViewState('input');
    }
  };

  const handleFinalGeneration = async (finalAnswers: any) => {
    setViewState('generating');
    try {
      const response = await api.post('/api/projects/generate', {
        prompt: input,
        answers: finalAnswers,
        nodeRegistry: NODE_REGISTRY
      });
      setGeneratedProject(response.data.project);
      setViewState('result');
    } catch (error) {
      console.error('Generation failed:', error);
      setViewState('input');
    }
  };

  const handleMCQSubmit = () => {
    handleFinalGeneration(answers);
  };

  const examples = [
    { title: "WhatsApp Sales Assistant", description: "Monitor orders, auto-reply, and log to Sheets.", prompt: "Create a WhatsApp bot for order monitoring." },
    { title: "Email Inbox Cleaner", description: "Scan Gmail, summarize offers, and archive.", prompt: "Build an automation for Gmail inbox cleaning." },
    { title: "Social Media Poster", description: "Generate content and schedule posts.", prompt: "Create a workflow for Instagram scheduling." }
  ];

  return (
    <div className={`flex flex-col h-full relative overflow-hidden ${theme === 'light' ? 'bg-gray-50' : 'bg-[#050608]'}`}>
      <div className="flex-1 flex flex-col items-center justify-center px-6 relative z-10">
        <AnimatePresence mode="wait">

          {/* STATE: INPUT */}
          {viewState === 'input' && (
            <motion.div
              key="input"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              className="w-full max-w-2xl flex flex-col items-center"
            >
              <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-8 border ${theme === 'light' ? 'bg-white border-gray-200 shadow-sm' : 'bg-white/5 border-white/10'}`}>
                <Plus size={32} className={theme === 'light' ? 'text-gray-900' : 'text-white'} />
              </div>
              <h2 className={`text-2xl font-bold michroma mb-2 text-center tracking-tight ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>What are we building today?</h2>
              <p className={`text-xs space-grotesk mb-10 text-center ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>Describe your automation, and I'll generate the workflow and a 4-word title.</p>

              <div className="w-full relative group">
                <div className={`glass-effect rounded-2xl border transition-all duration-300 overflow-hidden ${theme === 'light' ? 'border-gray-200 bg-white shadow-xl' : 'border-white/10 bg-white/[0.02] shadow-2xl backdrop-blur-xl'
                  }`}>
                  <textarea
                    ref={textAreaRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask OLAI to create anything..."
                    className={`w-full bg-transparent border-none outline-none resize-none min-h-[120px] max-h-[300px] text-md space-grotesk p-5 leading-relaxed ${theme === 'light' ? 'text-gray-900 placeholder-gray-400' : 'text-gray-100 placeholder-white/20'
                      }`}
                  />

                  {files.length > 0 && (
                    <div className="flex flex-wrap gap-2 px-5 pb-3">
                      {files.map((file, idx) => (
                        <div key={idx} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${theme === 'light' ? 'bg-gray-50 border-gray-200' : 'bg-white/5 border-white/10 text-white/80'}`}>
                          {file.type.startsWith('image/') ? <ImageIcon size={12} /> : <FileText size={12} />}
                          <span className="text-[10px] space-grotesk font-medium truncate max-w-[100px]">{file.name}</span>
                          <X size={10} className="ml-1 cursor-pointer hover:text-red-500" onClick={() => removeFile(idx)} />
                        </div>
                      ))}
                    </div>
                  )}

                  <div className={`flex items-center justify-between py-3 px-3 border-t ${theme === 'light' ? 'border-gray-50 bg-gray-50/30' : 'border-white/5 bg-white/[0.01]'}`}>
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => fileInputRef.current?.click()} className={`p-2 rounded-lg transition-all ${theme === 'light' ? 'hover:bg-gray-200 text-gray-500' : 'hover:bg-white/10 text-white/50'}`}><Paperclip size={18} /></button>
                      <button onClick={toggleRecording} className={`p-2 rounded-lg transition-all ${isRecording ? 'bg-red-500 text-white' : theme === 'light' ? 'hover:bg-gray-200 text-gray-500' : 'hover:bg-white/10 text-white/50'}`}>{isRecording ? <MicOff size={18} /> : <Mic size={18} />}</button>
                      <input type="file" ref={fileInputRef} onChange={handleFileChange} multiple className="hidden" />
                    </div>
                    <button onClick={handleStartAnalysis} disabled={!input.trim() && files.length === 0} className={`flex items-center gap-2 px-6 py-2 rounded-xl text-sm font-bold space-grotesk transition-all ${(!input.trim() && files.length === 0) ? 'opacity-30 grayscale' : theme === 'light' ? 'bg-gray-900 text-white hover:bg-black' : 'bg-white text-black hover:bg-gray-100'
                      }`}>
                      <span>Analyze Request</span>
                      <Wand2 size={16} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-12 w-full">
                {examples.map((ex, i) => (
                  <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 * i }} onClick={() => setInput(ex.prompt)} className={`p-4 rounded-xl border cursor-pointer transition-all hover:scale-[1.02] flex flex-col items-start ${theme === 'light' ? 'bg-white border-gray-200 hover:border-indigo-400' : 'bg-white/5 border-white/10 hover:border-white/30'}`}>
                    <Sparkles size={14} className="text-indigo-400 mb-3" />
                    <h4 className={`text-[13px] font-bold michroma mb-1.5 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>{ex.title}</h4>
                    <p className={`text-[11px] space-grotesk leading-relaxed ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>{ex.description}</p>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {/* STATE: ANALYZING / GENERATING */}
          {(viewState === 'analyzing' || viewState === 'generating') && (
            <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center">
              <div className="relative w-24 h-24 mb-6">
                <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }} className="absolute inset-0 border-t-2 border-r-2 border-indigo-500 rounded-full" />
                <div className="absolute inset-2 border-2 border-white/5 rounded-full" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Sparkles size={32} className="text-indigo-500 animate-pulse" />
                </div>
              </div>
              <h3 className={`text-xl font-bold michroma mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                {viewState === 'analyzing' ? 'Analyzing Requirements...' : 'Assembling Workflow...'}
              </h3>
              <p className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>OLAI AI is processing your request</p>
            </motion.div>
          )}

          {/* STATE: MCQ */}
          {viewState === 'mcq' && (
            <motion.div key="mcq" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="w-full max-w-3xl flex flex-col items-center">
              <div className="flex items-center gap-3 mb-8">
                <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
                  <Info size={24} className="text-indigo-500" />
                </div>
                <div>
                  <h2 className={`text-xl font-bold michroma ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>Quick Clarifications</h2>
                  <p className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>Help OLAI configure your nodes perfectly.</p>
                </div>
              </div>

              <div className="w-full space-y-6 max-h-[60vh] overflow-y-auto px-2 custom-scrollbar">
                {questions.map((q) => (
                  <div key={q.id} className={`p-6 rounded-2xl border ${theme === 'light' ? 'bg-white border-gray-200' : 'bg-white/5 border-white/10'}`}>
                    <p className={`text-sm font-bold michroma mb-4 ${theme === 'light' ? 'text-gray-800' : 'text-gray-200'}`}>{q.question}</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {q.options.map((opt) => (
                        <button
                          key={opt}
                          onClick={() => setAnswers(prev => ({ ...prev, [q.id]: { value: opt } }))}
                          className={`flex items-center justify-between p-3 rounded-xl border text-left text-xs transition-all ${answers[q.id]?.value === opt
                            ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400 font-bold'
                            : theme === 'light' ? 'border-gray-100 hover:border-gray-200 bg-gray-50' : 'border-white/5 hover:border-white/20 bg-white/5'
                            }`}
                        >
                          <span>{opt}</span>
                          {answers[q.id]?.value === opt && <CheckCircle2 size={14} />}
                        </button>
                      ))}
                      {q.allowCustom && (
                        <div className="col-span-1 md:col-span-2 relative">
                          <input
                            type="text"
                            placeholder="Other answer or upload file..."
                            className={`w-full p-4 pr-12 rounded-xl border text-xs outline-none ${theme === 'light' ? 'bg-gray-50 border-gray-100 focus:border-indigo-300' : 'bg-white/5 border-white/5 focus:border-white/20'
                              }`}
                            value={answers[q.id]?.value || ''}
                            onChange={(e) => setAnswers(prev => ({ ...prev, [q.id]: { ...prev[q.id], value: e.target.value } }))}
                          />
                          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
                            {answers[q.id]?.file && (
                              <span className="text-[10px] text-green-500 font-bold truncate max-w-[50px]">{answers[q.id].file?.name}</span>
                            )}
                            <button
                              onClick={() => {
                                const input = document.createElement('input');
                                input.type = 'file';
                                input.onchange = (e: any) => {
                                  const file = e.target.files?.[0];
                                  if (file) setAnswers(prev => ({ ...prev, [q.id]: { ...prev[q.id], file } }));
                                };
                                input.click();
                              }}
                              className="p-2 hover:bg-white/10 rounded-lg text-gray-500"
                            >
                              <Upload size={14} />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={handleMCQSubmit}
                className={`mt-8 flex items-center gap-2 px-10 py-3 rounded-2xl text-md font-bold michroma transition-all ${theme === 'light' ? 'bg-gray-900 text-white shadow-xl' : 'bg-white text-black shadow-2xl'
                  }`}
              >
                <span>Generate Strategy</span>
                <ChevronRight size={18} />
              </button>
            </motion.div>
          )}

          {/* STATE: RESULT (STUDIO) */}
          {viewState === 'result' && (
            <motion.div key="result" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-[200]">
              <ProjectStudio
                project={generatedProject}
                onBack={onBack}
              />
            </motion.div>
          )}

        </AnimatePresence>
      </div>

    </div>
  );
};
