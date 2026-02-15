
import React, { useState } from 'react';
import { Panel, Character, AspectRatio } from '../types.ts';
import { refinePrompt, generatePanelImage, getClarifyingQuestions, suggestNarration, editPanelImage } from '../services/geminiService.ts';

interface ComicPanelItemProps {
  panel: Panel;
  characters: Character[];
  aspectRatio: AspectRatio;
  projectTitle: string;
  artStyle: string;
  isSidebarOpen: boolean;
  onUpdate: (panelId: string, updates: Partial<Panel>) => void;
  onDelete: (panelId: string) => void;
}

const ASPECT_RATIOS: AspectRatio[] = ["1:1", "4:3", "16:9", "9:16", "3:4"];

const ComicPanelItem: React.FC<ComicPanelItemProps> = ({ panel, characters, aspectRatio, projectTitle, artStyle, isSidebarOpen, onUpdate, onDelete }) => {
  const [localAnswers, setLocalAnswers] = useState<string[]>([]);
  const [isEditingMode, setIsEditingMode] = useState(false);
  const [editInstruction, setEditInstruction] = useState('');

  const handleInitialGenerate = async () => {
    if (!panel.narration) return;
    try {
      onUpdate(panel.id, { status: 'analyzing' });
      const activePanelChars = characters.filter(c => panel.characterIds?.includes(c.id));
      const questions = await getClarifyingQuestions(panel.narration, activePanelChars);
      if (questions.length > 0) {
        onUpdate(panel.id, { status: 'clarifying', clarifyingQuestions: questions });
        setLocalAnswers(new Array(questions.length).fill(''));
      } else {
        await executeFinalGenerate([]);
      }
    } catch (error) {
      console.error(error);
      onUpdate(panel.id, { status: 'error' });
    }
  };

  const handleSuggestNarration = async () => {
    try {
      onUpdate(panel.id, { status: 'analyzing' });
      const activePanelChars = characters.filter(c => panel.characterIds?.includes(c.id));
      const suggested = await suggestNarration(projectTitle, panel.narration || "A dramatic scene", activePanelChars);
      onUpdate(panel.id, { narration: suggested, status: 'idle' });
    } catch (error) {
       onUpdate(panel.id, { status: 'error' });
    }
  };

  const handleApplyEdit = async () => {
    if (!panel.imageUrl || !editInstruction) return;
    try {
      onUpdate(panel.id, { status: 'generating' });
      const editedUrl = await editPanelImage(panel.imageUrl, editInstruction, aspectRatio);
      onUpdate(panel.id, { imageUrl: editedUrl, status: 'completed' });
      setIsEditingMode(false);
      setEditInstruction('');
    } catch (error) {
      onUpdate(panel.id, { status: 'error' });
    }
  };

  const executeFinalGenerate = async (answers: string[]) => {
    try {
      onUpdate(panel.id, { status: 'generating' });
      const activePanelChars = characters.filter(c => panel.characterIds?.includes(c.id));
      const optimizedPrompt = await refinePrompt(panel.narration, activePanelChars, answers, artStyle);
      const imageUrl = await generatePanelImage(optimizedPrompt, activePanelChars, aspectRatio);
      onUpdate(panel.id, { imageUrl, prompt: optimizedPrompt, status: 'completed' });
    } catch (error) {
      console.error(error);
      onUpdate(panel.id, { status: 'error' });
    }
  };

  return (
    <div className="group relative">
      {/* Background Glow */}
      <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-[2.5rem] blur opacity-0 group-hover:opacity-10 transition duration-1000 group-hover:duration-200"></div>
      
      <div className="relative bg-slate-900/40 rounded-[2rem] border border-white/5 overflow-hidden flex flex-col lg:flex-row shadow-2xl backdrop-blur-sm">
        {/* Canvas Area */}
        <div className="flex-1 min-h-[500px] bg-slate-950/50 relative flex items-center justify-center p-6 lg:p-12 overflow-hidden">
          <div className="absolute top-6 left-6 z-10 flex items-center gap-2">
            <span className="bg-indigo-600 text-white text-[10px] font-black px-3 py-1 rounded-lg uppercase tracking-widest shadow-lg shadow-indigo-500/20">Panel {panel.pageNumber}</span>
            {panel.imageUrl && <span className="bg-slate-800/80 text-slate-400 text-[10px] font-bold px-3 py-1 rounded-lg uppercase tracking-widest border border-white/5">{aspectRatio}</span>}
          </div>

          {!isSidebarOpen && (
            <button 
              onClick={() => window.confirm(`Remove Panel ${panel.pageNumber}?`) && onDelete(panel.id)}
              className="absolute top-6 right-6 z-20 text-slate-500 hover:text-red-400 p-2 hover:bg-red-500/10 rounded-full transition-all"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            </button>
          )}

          {panel.status === 'generating' && (
            <div className="absolute inset-0 z-30 bg-slate-950/90 flex flex-col items-center justify-center space-y-6 animate-in fade-in">
              <div className="relative">
                 <div className="w-16 h-16 border-2 border-indigo-500/20 rounded-full"></div>
                 <div className="absolute inset-0 w-16 h-16 border-t-2 border-indigo-500 rounded-full animate-spin"></div>
              </div>
              <p className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.3em] animate-pulse">Rendering Studio Scene</p>
            </div>
          )}

          {panel.imageUrl ? (
            <div className="relative w-full h-full flex items-center justify-center animate-in zoom-in-95 duration-700">
              <img src={panel.imageUrl} className="max-w-full max-h-full object-contain rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-white/10" />
              
              <div className="absolute bottom-6 right-6 flex gap-2 group-hover:opacity-100 opacity-0 transition-opacity">
                <button 
                  onClick={() => setIsEditingMode(!isEditingMode)}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black px-6 py-3 rounded-full shadow-xl transition-all uppercase tracking-widest"
                >
                  {isEditingMode ? 'Close Studio' : 'Edit Image'}
                </button>
                <button 
                  onClick={handleInitialGenerate}
                  className="bg-slate-900/80 hover:bg-slate-800 text-white text-[10px] font-black px-6 py-3 rounded-full border border-white/10 backdrop-blur shadow-xl transition-all uppercase tracking-widest"
                >
                  Regenerate
                </button>
              </div>

              {isEditingMode && (
                <div className="absolute inset-x-6 bottom-20 z-40 bg-slate-900/90 backdrop-blur-xl p-6 rounded-3xl border border-indigo-500/30 animate-in slide-in-from-bottom-4 shadow-2xl">
                   <div className="flex gap-4">
                      <input 
                        type="text"
                        value={editInstruction}
                        onChange={(e) => setEditInstruction(e.target.value)}
                        placeholder="e.g. Add rain effect, change background to red..."
                        className="flex-1 bg-slate-950 border border-white/5 rounded-2xl px-5 py-3 text-sm text-white focus:border-indigo-500 outline-none"
                      />
                      <button onClick={handleApplyEdit} className="bg-indigo-600 text-white text-[10px] font-black px-6 rounded-2xl hover:bg-indigo-500 transition-all uppercase">Apply Modification</button>
                   </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-10">
              <div className="text-center space-y-2">
                 <h3 className="display-font text-xl font-bold text-slate-500 opacity-50 uppercase tracking-widest">Unrendered Canvas</h3>
                 <p className="text-[10px] text-slate-600 font-bold uppercase tracking-widest">Awaiting story data</p>
              </div>
              
              <button 
                onClick={handleInitialGenerate} 
                className={`
                   px-10 py-5 rounded-[2rem] font-black text-xs uppercase tracking-[0.2em] transition-all shadow-2xl
                   ${panel.narration ? 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-indigo-500/20 transform hover:-translate-y-1' : 'bg-slate-900 text-slate-700 cursor-not-allowed'}
                `}
                disabled={!panel.narration || panel.status === 'analyzing'}
              >
                {panel.status === 'analyzing' ? 'Analyzing...' : 'Render Panel'}
              </button>
              
              <div className="space-y-4 text-center">
                 <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Select Canvas Proportion</p>
                 <div className="flex gap-2">
                    {ASPECT_RATIOS.map(ratio => (
                      <button 
                        key={ratio}
                        onClick={() => onUpdate(panel.id, { aspectRatio: ratio })}
                        className={`px-4 py-2 rounded-xl text-[10px] font-bold border transition-all ${aspectRatio === ratio ? 'bg-indigo-600/10 text-indigo-400 border-indigo-500/50' : 'bg-transparent text-slate-600 border-white/5 hover:border-white/10'}`}
                      >
                        {ratio}
                      </button>
                    ))}
                 </div>
              </div>
            </div>
          )}
        </div>

        {/* Controls Pane */}
        <div className="w-full lg:w-96 border-l border-white/5 p-8 flex flex-col space-y-8 bg-slate-900/20 backdrop-blur-sm">
          <div className="space-y-4">
            <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Assigned Characters</h4>
            <div className="flex gap-3 flex-wrap">
              {characters.map(c => (
                <button 
                  key={c.id} 
                  onClick={() => {
                    const ids = panel.characterIds || [];
                    onUpdate(panel.id, { characterIds: ids.includes(c.id) ? ids.filter(i => i !== c.id) : [...ids, c.id] });
                  }}
                  className={`w-12 h-12 rounded-2xl border-2 transition-all overflow-hidden ${panel.characterIds?.includes(c.id) ? 'border-indigo-500 scale-110 shadow-lg shadow-indigo-500/20' : 'border-white/5 grayscale opacity-40 hover:opacity-100 hover:grayscale-0'}`}
                  title={c.name}
                >
                  <img src={c.imageUrl} className="w-full h-full object-cover" />
                </button>
              ))}
              {characters.length === 0 && <p className="text-[10px] text-slate-700 font-bold uppercase py-2">No characters in issue cast</p>}
            </div>
          </div>
          
          <div className="flex-1 space-y-4">
            <div className="flex items-center justify-between">
               <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Story Narration</label>
               <button 
                 onClick={handleSuggestNarration}
                 className="text-[9px] font-black text-indigo-400 uppercase tracking-widest hover:text-indigo-300 transition-colors"
               >
                 AI Refiner
               </button>
            </div>
            <textarea 
              value={panel.narration} 
              onChange={(e) => onUpdate(panel.id, { narration: e.target.value })}
              className="w-full bg-slate-950/50 text-white text-sm p-5 rounded-2xl border border-white/5 outline-none focus:border-indigo-500/30 h-48 resize-none transition-all leading-relaxed"
              placeholder="Describe the action and atmosphere..."
            />
          </div>

          {panel.status === 'clarifying' && panel.clarifyingQuestions && (
             <div className="space-y-4 bg-indigo-600/5 p-6 rounded-2xl border border-indigo-500/20 animate-in slide-in-from-bottom-4">
               <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-400"></div>
                  <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Studio Consultation</p>
               </div>
               {panel.clarifyingQuestions.map((q, idx) => (
                 <div key={idx} className="space-y-2">
                   <p className="text-xs text-slate-400 font-medium leading-relaxed">{q}</p>
                   <input 
                     type="text"
                     value={localAnswers[idx] || ''}
                     onChange={(e) => {
                       const next = [...localAnswers];
                       next[idx] = e.target.value;
                       setLocalAnswers(next);
                     }}
                     className="w-full bg-slate-950 text-white text-xs p-3 rounded-xl border border-white/5 focus:border-indigo-500/50 outline-none transition-all"
                     placeholder="Director's intent..."
                   />
                 </div>
               ))}
               <button 
                 onClick={() => executeFinalGenerate(localAnswers)}
                 className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black rounded-xl uppercase tracking-widest shadow-xl shadow-indigo-500/20 transition-all"
               >
                 Confirm Selection
               </button>
             </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ComicPanelItem;
