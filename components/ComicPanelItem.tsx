
import React, { useState } from 'react';
import { Panel, Character, AspectRatio } from '../types';
import { refinePrompt, generatePanelImage, editPanelImage, getClarifyingQuestions, suggestNarration } from '../services/geminiService';

interface ComicPanelItemProps {
  panel: Panel;
  characters: Character[];
  aspectRatio: AspectRatio;
  projectTitle: string;
  artStyle: string;
  onUpdate: (panelId: string, updates: Partial<Panel>) => void;
}

const ComicPanelItem: React.FC<ComicPanelItemProps> = ({ panel, characters, aspectRatio, projectTitle, artStyle, onUpdate }) => {
  const [editPrompt, setEditPrompt] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [localAnswers, setLocalAnswers] = useState<string[]>([]);

  const handleInitialGenerate = async () => {
    if (!panel.narration) return;
    try {
      onUpdate(panel.id, { status: 'analyzing' });
      const questions = await getClarifyingQuestions(panel.narration, characters);
      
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

  const handleSuggest = async () => {
    try {
      setIsSuggesting(true);
      const suggestion = await suggestNarration(projectTitle, panel.narration, characters);
      onUpdate(panel.id, { narration: suggestion });
    } catch (error) {
      console.error(error);
    } finally {
      setIsSuggesting(false);
    }
  };

  const handleClarificationSubmit = async () => {
    await executeFinalGenerate(localAnswers);
  };

  const executeFinalGenerate = async (answers: string[]) => {
    try {
      onUpdate(panel.id, { status: 'generating' });
      const optimizedPrompt = await refinePrompt(panel.narration, characters, answers, artStyle);
      const imageUrl = await generatePanelImage(optimizedPrompt, characters, aspectRatio);
      onUpdate(panel.id, { 
        imageUrl, 
        prompt: optimizedPrompt, 
        status: 'completed', 
        answers: answers,
        clarifyingQuestions: undefined 
      });
    } catch (error) {
      console.error(error);
      onUpdate(panel.id, { status: 'error' });
    }
  };

  const handleEdit = async () => {
    if (!panel.imageUrl || !editPrompt) return;
    try {
      setIsEditing(true);
      const newImageUrl = await editPanelImage(panel.imageUrl, editPrompt, aspectRatio);
      onUpdate(panel.id, { imageUrl: newImageUrl });
      setEditPrompt('');
    } catch (error) {
      console.error(error);
    } finally {
      setIsEditing(false);
    }
  };

  const renderStatusLayer = () => {
    switch (panel.status) {
      case 'analyzing':
        return (
          <div className="absolute inset-0 z-20 bg-slate-900/90 flex flex-col items-center justify-center space-y-4 p-8 text-center">
            <div className="w-16 h-1 bg-yellow-400 animate-[shimmer_2s_infinite]"></div>
            <p className="comic-font text-2xl text-yellow-400">ANALYZING STORYBOARD...</p>
          </div>
        );
      case 'clarifying':
        return (
          <div className="absolute inset-0 z-20 bg-slate-950/95 flex flex-col p-8 space-y-6 overflow-y-auto">
            <h3 className="comic-font text-3xl text-yellow-400 uppercase">Wait! The artist needs clarity...</h3>
            <div className="space-y-6">
              {panel.clarifyingQuestions?.map((q, idx) => (
                <div key={idx} className="space-y-2">
                  <p className="text-white font-bold text-lg">"{q}"</p>
                  <input 
                    type="text" 
                    value={localAnswers[idx] || ''}
                    onChange={(e) => {
                      const newAns = [...localAnswers];
                      newAns[idx] = e.target.value;
                      setLocalAnswers(newAns);
                    }}
                    placeholder="Type your answer..."
                    className="w-full bg-slate-800 border-2 border-slate-700 rounded px-4 py-2 text-white focus:border-yellow-400 outline-none"
                  />
                </div>
              ))}
            </div>
            <div className="flex gap-4 pt-4">
              <button 
                onClick={handleClarificationSubmit}
                className="flex-1 bg-yellow-400 text-black comic-font text-2xl py-3 rounded shadow-lg hover:bg-yellow-300 transition-transform active:scale-95"
              >
                PROCEED TO INKING
              </button>
              <button 
                onClick={() => onUpdate(panel.id, { status: 'idle', clarifyingQuestions: undefined })}
                className="px-6 bg-slate-700 text-white comic-font text-xl rounded py-3 hover:bg-slate-600"
              >
                CANCEL
              </button>
            </div>
          </div>
        );
      case 'generating':
        return (
          <div className="absolute inset-0 z-20 bg-slate-900/95 flex flex-col items-center justify-center space-y-6">
            <div className="relative w-24 h-24">
               <div className="absolute inset-0 border-8 border-slate-800 rounded-full"></div>
               <div className="absolute inset-0 border-8 border-yellow-400 rounded-full border-t-transparent animate-spin"></div>
            </div>
            <div className="text-center space-y-2">
              <p className="comic-font text-3xl text-yellow-400">INKING & COLORING...</p>
              <p className="text-xs text-slate-500 uppercase tracking-widest font-bold">STAY TUNED, TRUE BELIEVER!</p>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  const getAspectRatioClass = () => {
    switch(aspectRatio) {
      case '1:1': return 'aspect-square';
      case '4:3': return 'aspect-[4/3]';
      case '16:9': return 'aspect-video';
      case '9:16': return 'aspect-[9/16]';
      case '3:4': return 'aspect-[3/4]';
      default: return 'aspect-video';
    }
  };

  return (
    <div className="bg-slate-900 border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] p-4 relative overflow-hidden">
      <div className="absolute top-0 left-0 bg-black text-white px-4 py-1 comic-font text-xl transform -skew-x-12 z-10">
        PANEL {panel.pageNumber}
      </div>

      {renderStatusLayer()}

      <div className="mt-8 space-y-4">
        {panel.imageUrl ? (
          <div className={`relative ${getAspectRatioClass()} bg-slate-800 border-2 border-black group overflow-hidden max-h-[600px] flex items-center justify-center`}>
            <img src={panel.imageUrl} alt={`Panel ${panel.pageNumber}`} className="max-w-full max-h-full object-contain" />
            
            <div className="absolute inset-x-0 bottom-0 bg-black/80 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300">
               <div className="flex gap-2">
                 <input 
                  type="text" 
                  value={editPrompt}
                  onChange={(e) => setEditPrompt(e.target.value)}
                  placeholder="AI Edit: e.g. 'Add rain', 'Make it cinematic'..."
                  className="flex-1 bg-slate-700 border border-slate-600 rounded px-3 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-yellow-400"
                 />
                 <button 
                  onClick={handleEdit}
                  disabled={isEditing}
                  className="bg-yellow-400 text-black px-4 py-1 rounded comic-font hover:bg-yellow-300 disabled:opacity-50"
                 >
                  {isEditing ? 'INKING...' : 'APPLY'}
                 </button>
               </div>
            </div>

            <button 
              onClick={handleInitialGenerate}
              className="absolute top-4 right-4 bg-white/10 hover:bg-white/30 backdrop-blur-md text-white p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
              title="Regenerate from Scratch"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
          </div>
        ) : (
          <div className={`relative ${getAspectRatioClass()} bg-slate-800 border-2 border-dashed border-slate-700 flex flex-col items-center justify-center space-y-4 p-8 text-center max-h-[600px]`}>
            {panel.status === 'idle' && (
              <div className="space-y-4 max-w-sm">
                <div className="bg-slate-700/50 p-6 rounded-full inline-block">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                  </svg>
                </div>
                <p className="text-slate-400 comic-font text-lg">Artboard Empty. Narrative Required.</p>
                <button 
                  onClick={handleInitialGenerate}
                  disabled={!panel.narration.trim()}
                  className="bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-white px-8 py-3 rounded-md comic-font text-2xl transition-all hover:scale-105 active:scale-95 shadow-xl disabled:cursor-not-allowed"
                >
                  DRAW THIS SCENE
                </button>
              </div>
            )}
          </div>
        )}

        <div className="bg-white p-4 border-2 border-black shadow-inner">
          <div className="flex items-center justify-between mb-1">
            <label className="block comic-font text-black text-lg uppercase">Scene Narration</label>
            <div className="flex items-center gap-2">
               <button 
                onClick={handleSuggest}
                disabled={isSuggesting}
                className="group flex items-center gap-1.5 bg-purple-100 hover:bg-purple-200 text-purple-700 px-3 py-1 rounded-full text-xs font-bold transition-all active:scale-95 disabled:opacity-50"
                title="AI Story Assistant"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className={`h-3.5 w-3.5 ${isSuggesting ? 'animate-spin' : 'group-hover:rotate-12'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                {isSuggesting ? 'WRITING...' : 'AI SUGGEST'}
              </button>
              {panel.imageUrl && (
                <span className="text-[10px] bg-yellow-400 text-black px-2 py-0.5 rounded font-bold uppercase tracking-tighter">Edit to Regenerate</span>
              )}
            </div>
          </div>
          <textarea
            value={panel.narration}
            onChange={(e) => onUpdate(panel.id, { narration: e.target.value })}
            placeholder="Describe what's happening in this panel..."
            className="w-full bg-transparent text-slate-800 handwritten text-xl font-bold focus:outline-none resize-none min-h-[80px]"
          />
        </div>
      </div>
    </div>
  );
};

export default ComicPanelItem;
