
import React, { useState } from 'react';
import { Panel, Character, AspectRatio } from '../types.ts';
import { refinePrompt, generatePanelImage, editPanelImage, getClarifyingQuestions, suggestNarration } from '../services/geminiService.ts';

interface ComicPanelItemProps {
  panel: Panel;
  characters: Character[];
  aspectRatio: AspectRatio;
  projectTitle: string;
  artStyle: string;
  onUpdate: (panelId: string, updates: Partial<Panel>) => void;
  onDelete: (panelId: string) => void;
}

const ComicPanelItem: React.FC<ComicPanelItemProps> = ({ panel, characters, aspectRatio, projectTitle, artStyle, onUpdate, onDelete }) => {
  const [editPrompt, setEditPrompt] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [localAnswers, setLocalAnswers] = useState<string[]>([]);
  const [activeOverrideId, setActiveOverrideId] = useState<string | null>(null);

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
    <div className="bg-slate-900 rounded-3xl border border-white/10 overflow-hidden relative group">
      <div className="flex flex-col lg:flex-row">
        <div className="flex-1 min-h-[400px] bg-black relative flex items-center justify-center p-4">
          <div className="absolute top-4 left-4 z-10 bg-black/60 text-white text-[10px] font-black px-3 py-1 rounded-full border border-white/10 uppercase tracking-widest">
            Panel {panel.pageNumber}
          </div>
          
          <button 
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (window.confirm(`Delete Panel ${panel.pageNumber}?`)) {
                onDelete(panel.id);
              }
            }}
            className="absolute top-4 right-4 z-50 bg-red-500 hover:bg-red-600 text-white p-2.5 rounded-full shadow-xl transition-all hover:scale-110 active:scale-90"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          </button>

          {panel.status === 'generating' && (
            <div className="absolute inset-0 z-20 bg-black/80 flex flex-col items-center justify-center space-y-4">
              <div className="w-10 h-10 border-4 border-yellow-400 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-xs font-black text-white uppercase tracking-widest">Generating Art...</p>
            </div>
          )}

          {panel.imageUrl ? (
            <img src={panel.imageUrl} className="w-full h-full object-contain rounded-xl" />
          ) : (
            <button onClick={handleInitialGenerate} className="bg-white text-black font-black px-8 py-4 rounded-full hover:bg-slate-200 transition-all uppercase tracking-widest text-xs">Generate Art</button>
          )}
        </div>

        <div className="w-full lg:w-80 border-l border-white/5 p-5 space-y-6">
          <div className="space-y-3">
            <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Cast In Scene</h4>
            <div className="flex gap-2 flex-wrap">
              {characters.map(c => (
                <button 
                  key={c.id} 
                  onClick={() => {
                    const ids = panel.characterIds || [];
                    onUpdate(panel.id, { characterIds: ids.includes(c.id) ? ids.filter(i => i !== c.id) : [...ids, c.id] });
                  }}
                  className={`w-10 h-10 rounded-full border-2 overflow-hidden transition-all ${panel.characterIds?.includes(c.id) ? 'border-yellow-400 scale-110' : 'border-transparent grayscale'}`}
                >
                  <img src={c.imageUrl} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>
          
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Narration</label>
            <textarea 
              value={panel.narration} 
              onChange={(e) => onUpdate(panel.id, { narration: e.target.value })}
              className="w-full bg-slate-800 text-white text-xs p-3 rounded-xl border border-white/5 outline-none focus:border-white/20 h-32 resize-none"
              placeholder="Action and dialogue..."
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ComicPanelItem;
