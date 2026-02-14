
import React, { useState } from 'react';
import { Panel, Character, AspectRatio } from '../types';
import { refinePrompt, generatePanelImage, editPanelImage, getClarifyingQuestions, suggestNarration } from '../services/geminiService';

interface ComicPanelItemProps {
  panel: Panel;
  characters: Character[]; // This is the "Issue Cast" passed from App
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

  // Helper to toggle a character in the scene
  const toggleCharacterInScene = (charId: string) => {
    const currentIds = panel.characterIds || [];
    let newIds;
    if (currentIds.includes(charId)) {
      newIds = currentIds.filter(id => id !== charId);
      // Close override if we removed the char
      if (activeOverrideId === charId) setActiveOverrideId(null);
    } else {
      newIds = [...currentIds, charId];
    }
    onUpdate(panel.id, { characterIds: newIds });
  };

  // Helper to update costume override
  const updateCostumeOverride = (charId: string, text: string) => {
    onUpdate(panel.id, {
      characterOverrides: {
        ...(panel.characterOverrides || {}),
        [charId]: text
      }
    });
  };

  const handleInitialGenerate = async () => {
    if (!panel.narration) return;
    try {
      onUpdate(panel.id, { status: 'analyzing' });
      
      // Filter characters active in this panel
      const activePanelChars = characters.filter(c => (panel.characterIds || []).includes(c.id));
      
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

  const handleSuggest = async () => {
    try {
      setIsSuggesting(true);
      // Pass only active characters for context if any are selected, otherwise all available
      const contextChars = (panel.characterIds?.length || 0) > 0 
        ? characters.filter(c => panel.characterIds?.includes(c.id))
        : characters;
        
      const suggestion = await suggestNarration(projectTitle, panel.narration, contextChars);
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
      
      // Calculate new narration by appending answers to persist context
      let finalNarration = panel.narration.trim();
      if (answers.length > 0) {
        // Ensure punctuation
        if (!finalNarration.endsWith('.') && !finalNarration.endsWith('!') && !finalNarration.endsWith('?')) {
          finalNarration += '.';
        }
        
        const details = answers.filter(a => a && a.trim().length > 0).join(". ");
        if (details) {
          finalNarration += ` ${details}.`;
        }
      }

      // Prepare characters with overrides
      const activePanelChars = characters
        .filter(c => (panel.characterIds || []).includes(c.id))
        .map(c => ({
          ...c,
          description: (panel.characterOverrides && panel.characterOverrides[c.id]) 
            ? panel.characterOverrides[c.id] 
            : c.description
        }));

      const optimizedPrompt = await refinePrompt(finalNarration, activePanelChars, answers, artStyle);
      const imageUrl = await generatePanelImage(optimizedPrompt, activePanelChars, aspectRatio);
      
      onUpdate(panel.id, { 
        imageUrl, 
        prompt: optimizedPrompt, 
        status: 'completed', 
        answers: undefined, // Clear answers as they are merged into narration
        clarifyingQuestions: undefined,
        narration: finalNarration // Update the narration field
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
          <div className="absolute inset-0 z-20 bg-black/60 backdrop-blur-md flex flex-col items-center justify-center space-y-4 p-8 text-center animate-in fade-in">
             <div className="flex space-x-2">
                <div className="w-3 h-3 bg-yellow-400 rounded-full animate-bounce delay-75"></div>
                <div className="w-3 h-3 bg-yellow-400 rounded-full animate-bounce delay-150"></div>
                <div className="w-3 h-3 bg-yellow-400 rounded-full animate-bounce delay-300"></div>
             </div>
            <p className="font-bold text-white tracking-widest uppercase text-sm">Analyzing Script</p>
          </div>
        );
      case 'clarifying':
        return (
          <div className="absolute inset-0 z-20 bg-slate-950/95 backdrop-blur-xl flex flex-col p-8 animate-in fade-in overflow-y-auto">
            <h3 className="font-bold text-2xl text-yellow-400 mb-6 font-display">Director's Questions</h3>
            <div className="space-y-6 flex-1">
              {panel.clarifyingQuestions?.map((q, idx) => (
                <div key={idx} className="space-y-3">
                  <p className="text-white text-lg leading-relaxed">{q}</p>
                  <input 
                    type="text" 
                    value={localAnswers[idx] || ''}
                    onChange={(e) => {
                      const newAns = [...localAnswers];
                      newAns[idx] = e.target.value;
                      setLocalAnswers(newAns);
                    }}
                    autoFocus={idx === 0}
                    placeholder="Provide details..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400 outline-none transition-all"
                  />
                </div>
              ))}
            </div>
            <div className="flex gap-4 pt-6 mt-auto">
              <button 
                onClick={handleClarificationSubmit}
                className="flex-1 bg-yellow-400 text-black font-bold text-lg py-3 rounded-xl shadow-lg hover:bg-yellow-300 transition-all active:scale-95"
              >
                RENDER PANEL
              </button>
              <button 
                onClick={() => onUpdate(panel.id, { status: 'idle', clarifyingQuestions: undefined })}
                className="px-6 bg-slate-800 text-slate-300 font-bold rounded-xl py-3 hover:bg-slate-700 border border-white/5"
              >
                CANCEL
              </button>
            </div>
          </div>
        );
      case 'generating':
        return (
          <div className="absolute inset-0 z-20 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center space-y-6 animate-in fade-in">
            <div className="relative w-20 h-20">
               <div className="absolute inset-0 border-4 border-slate-700 rounded-full"></div>
               <div className="absolute inset-0 border-4 border-yellow-400 rounded-full border-t-transparent animate-spin"></div>
            </div>
            <div className="text-center">
              <p className="text-lg font-bold text-white tracking-wider">GENERATING ART</p>
              <p className="text-xs text-slate-400 mt-1">This may take a moment...</p>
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
    <div className="group/panel bg-slate-900/40 backdrop-blur-md border border-white/10 flex flex-col lg:flex-row overflow-hidden rounded-3xl shadow-2xl transition-all hover:border-white/20 relative">
      
      {/* Left Column: Image Stage */}
      <div className="flex-1 relative bg-black/50 p-2 lg:p-4 flex items-center justify-center min-h-[400px]">
         
         {/* Panel Header */}
         <div className="absolute top-6 left-6 z-10 flex items-center gap-3 pointer-events-none">
            <div className="bg-slate-900/80 backdrop-blur border border-white/10 text-white font-black px-4 py-1.5 rounded-full text-xs tracking-widest uppercase shadow-lg">
              Panel {panel.pageNumber}
            </div>
         </div>
         
         {/* Delete Action - Enhanced Visibility and Clickability */}
         <div className="absolute top-6 right-6 z-40">
            <button 
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if(window.confirm("Are you sure you want to delete this panel?")) {
                  onDelete(panel.id);
                }
              }}
              className="bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white p-2.5 rounded-full backdrop-blur border border-red-500/20 hover:border-red-500 shadow-lg transition-all transform hover:scale-110 cursor-pointer pointer-events-auto flex items-center justify-center group/del"
              title="Delete Panel"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              <span className="hidden group-hover/del:inline-block ml-2 text-xs font-bold pr-1">DELETE</span>
            </button>
         </div>

         {renderStatusLayer()}

         <div className={`relative w-full max-w-4xl mx-auto ${getAspectRatioClass()} bg-slate-800/50 rounded-xl overflow-hidden shadow-2xl border border-white/5`}>
           {panel.imageUrl ? (
             <>
               <img src={panel.imageUrl} alt={`Panel ${panel.pageNumber}`} className="w-full h-full object-contain" />
               {/* Hover Edit Controls */}
               <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/90 via-black/60 to-transparent opacity-0 hover:opacity-100 transition-opacity flex items-end gap-3 backdrop-blur-[2px]">
                  <div className="flex-1">
                    <input 
                      type="text" 
                      value={editPrompt}
                      onChange={(e) => setEditPrompt(e.target.value)}
                      placeholder="Type instruction to fix image (e.g., 'Make sky blue')..."
                      className="w-full bg-black/50 border border-white/20 rounded-lg px-4 py-2 text-sm text-white focus:border-yellow-400 focus:outline-none placeholder-white/30"
                    />
                  </div>
                  <button 
                    onClick={handleEdit}
                    disabled={isEditing || !editPrompt}
                    className="bg-yellow-400 text-black font-bold px-6 py-2 rounded-lg disabled:opacity-50 hover:bg-yellow-300 transition-colors text-sm"
                  >
                    FIX ART
                  </button>
                  <button 
                    onClick={handleInitialGenerate}
                    className="bg-white/10 text-white p-2 rounded-lg hover:bg-white/20 border border-white/10"
                    title="Regenerate completely"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
               </div>
             </>
           ) : (
             <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center p-8 space-y-6 max-w-sm">
                   <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-white/5 text-slate-600 mb-2">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                       <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                     </svg>
                   </div>
                   {panel.narration ? (
                      <div className="animate-in fade-in slide-in-from-bottom-2">
                        <button 
                        onClick={handleInitialGenerate}
                        className="bg-gradient-to-r from-yellow-400 to-orange-400 hover:from-yellow-300 hover:to-orange-300 text-black font-black py-3 px-8 rounded-full shadow-lg shadow-yellow-500/20 transition-all transform hover:scale-105"
                      >
                        GENERATE ART
                      </button>
                    </div>
                   ) : (
                     <p className="text-slate-500 font-medium text-sm">Draft narration to enable generation.</p>
                   )}
                </div>
             </div>
           )}
         </div>
      </div>

      {/* Right Column: Controls */}
      <div className="w-full lg:w-96 bg-slate-900/50 backdrop-blur-xl border-l border-white/5 flex flex-col">
        
        {/* Visual Cast Selector */}
        <div className="p-5 border-b border-white/5">
           <div className="flex items-center justify-between mb-4">
             <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Active Characters</h4>
             <span className="text-[10px] text-slate-500 bg-white/5 px-2 py-0.5 rounded-full">{characters.length} Available</span>
           </div>
           
           <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
              {characters.length === 0 ? (
                <div className="w-full py-4 border border-dashed border-white/10 rounded-lg text-center">
                    <p className="text-xs text-slate-500 italic">No cast in this issue.</p>
                </div>
              ) : (
                characters.map(char => {
                  const isSelected = (panel.characterIds || []).includes(char.id);
                  const hasOverride = panel.characterOverrides && panel.characterOverrides[char.id];

                  return (
                    <div key={char.id} className="flex-shrink-0 flex flex-col items-center gap-2 group/char">
                       <button
                         onClick={() => toggleCharacterInScene(char.id)}
                         className={`
                           w-12 h-12 rounded-full border-2 overflow-hidden transition-all relative shadow-lg
                           ${isSelected ? 'border-yellow-400 ring-2 ring-yellow-400/20 grayscale-0 scale-105' : 'border-slate-700 grayscale opacity-50 hover:opacity-100 hover:scale-105'}
                         `}
                         title={char.name}
                       >
                         <img src={char.imageUrl} className="w-full h-full object-cover" />
                         {isSelected && hasOverride && (
                           <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-purple-500 border-2 border-slate-900 rounded-full z-10"></div>
                         )}
                       </button>
                       {isSelected && (
                         <button 
                           onClick={() => setActiveOverrideId(activeOverrideId === char.id ? null : char.id)}
                           className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wide transition-colors ${hasOverride ? 'bg-purple-500/20 text-purple-300' : 'bg-white/5 text-slate-400 hover:text-white'}`}
                         >
                           {hasOverride ? 'Modded' : 'Edit Look'}
                         </button>
                       )}
                    </div>
                  );
                })
              )}
           </div>

           {/* Active Costume Override Input */}
           {activeOverrideId && (
             <div className="mt-4 p-3 bg-slate-800/50 rounded-xl border border-purple-500/20 animate-in fade-in slide-in-from-top-2">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] text-purple-300 font-bold uppercase tracking-wide flex items-center gap-2">
                     <div className="w-1.5 h-1.5 rounded-full bg-purple-500"></div>
                     {characters.find(c => c.id === activeOverrideId)?.name} Costume
                  </span>
                  <button onClick={() => setActiveOverrideId(null)} className="text-slate-500 hover:text-white">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                  </button>
                </div>
                <textarea 
                  value={(panel.characterOverrides && panel.characterOverrides[activeOverrideId]) || characters.find(c => c.id === activeOverrideId)?.description || ''}
                  onChange={(e) => updateCostumeOverride(activeOverrideId, e.target.value)}
                  className="w-full bg-slate-900/50 text-xs text-slate-200 p-3 rounded-lg border border-white/5 focus:outline-none focus:border-purple-500/50 h-20 resize-none placeholder-slate-600"
                  placeholder="Describe specific clothing for this panel..."
                />
             </div>
           )}
        </div>

        {/* Narrative Section */}
        <div className="flex-1 p-5 flex flex-col gap-3">
           <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Script / Narration</label>
              <button 
                onClick={handleSuggest}
                disabled={isSuggesting}
                className="text-[10px] bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white px-2.5 py-1 rounded-md flex items-center gap-1.5 disabled:opacity-50 transition-colors border border-white/5"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>
                 {isSuggesting ? 'Thinking...' : 'Auto-Complete'}
              </button>
           </div>
           
           <div className="flex-1 relative group">
              <textarea
                value={panel.narration}
                onChange={(e) => onUpdate(panel.id, { narration: e.target.value })}
                placeholder="Describe the action, setting, and dialogue..."
                className="w-full h-full bg-slate-800/30 border border-white/10 rounded-xl p-4 text-slate-200 text-sm leading-relaxed resize-none focus:outline-none focus:bg-slate-800/50 focus:border-white/20 transition-all placeholder-slate-600 font-sans"
                style={{ minHeight: '120px' }}
              />
              <div className="absolute bottom-3 right-3 pointer-events-none opacity-20">
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
              </div>
           </div>
        </div>

      </div>
    </div>
  );
};

export default ComicPanelItem;
