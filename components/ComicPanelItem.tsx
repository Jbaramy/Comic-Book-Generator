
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
          <div className="absolute inset-0 z-20 bg-slate-900/90 flex flex-col items-center justify-center space-y-4 p-8 text-center backdrop-blur-sm">
            <div className="w-16 h-1 bg-yellow-400 animate-[shimmer_2s_infinite]"></div>
            <p className="comic-font text-2xl text-yellow-400 tracking-wider">ANALYZING SCENE...</p>
          </div>
        );
      case 'clarifying':
        return (
          <div className="absolute inset-0 z-20 bg-slate-950/95 flex flex-col p-8 space-y-6 overflow-y-auto">
            <h3 className="comic-font text-3xl text-yellow-400 uppercase">Director's Notes</h3>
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
                RENDER PANEL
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
    <div className="bg-slate-900 border-2 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,0.5)] flex flex-col md:flex-row overflow-hidden rounded-lg">
      
      {/* Left Column: Image Stage */}
      <div className="flex-1 relative bg-black p-1">
         {/* Panel Label & Toolbar */}
         <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
            <span className="bg-yellow-400 text-black font-black px-3 py-1 text-lg border-2 border-black shadow-sm transform -rotate-2 inline-block comic-font">
              PANEL {panel.pageNumber}
            </span>
         </div>
         
         {/* Delete Button */}
         <div className="absolute top-4 right-4 z-10">
            <button 
              onClick={() => {
                if(window.confirm("Are you sure you want to delete this panel?")) {
                  onDelete(panel.id);
                }
              }}
              className="bg-red-600 hover:bg-red-500 text-white p-2 rounded-full shadow-lg border-2 border-black transition-transform hover:scale-110"
              title="Delete Panel"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
         </div>

         {renderStatusLayer()}

         <div className={`relative w-full ${getAspectRatioClass()} bg-slate-800 flex items-center justify-center overflow-hidden border border-slate-700`}>
           {panel.imageUrl ? (
             <>
               <img src={panel.imageUrl} alt={`Panel ${panel.pageNumber}`} className="w-full h-full object-contain" />
               {/* Hover Controls */}
               <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/90 to-transparent opacity-0 hover:opacity-100 transition-opacity flex items-end gap-2">
                  <div className="flex-1">
                    <input 
                      type="text" 
                      value={editPrompt}
                      onChange={(e) => setEditPrompt(e.target.value)}
                      placeholder="Type to edit image..."
                      className="w-full bg-slate-800/80 backdrop-blur border border-slate-500 rounded px-3 py-1.5 text-sm text-white focus:border-yellow-400 focus:outline-none"
                    />
                  </div>
                  <button 
                    onClick={handleEdit}
                    disabled={isEditing || !editPrompt}
                    className="bg-yellow-400 text-black font-bold px-4 py-1.5 rounded disabled:opacity-50 hover:bg-yellow-300"
                  >
                    FIX
                  </button>
                  <button 
                    onClick={handleInitialGenerate}
                    className="bg-slate-700 text-white p-1.5 rounded hover:bg-slate-600"
                    title="Regenerate completely"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
               </div>
             </>
           ) : (
             <div className="text-center p-8 space-y-4 max-w-sm">
                <div className="text-slate-600">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                {panel.narration ? (
                   <button 
                   onClick={handleInitialGenerate}
                   className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 px-6 rounded-full shadow-lg hover:shadow-blue-500/20 transition-all transform hover:scale-105"
                 >
                   GENERATE ART
                 </button>
                ) : (
                  <p className="text-slate-500 font-medium text-sm">Describe the scene below to start.</p>
                )}
             </div>
           )}
         </div>
      </div>

      {/* Right Column: Narrative & Cast Controls */}
      <div className="w-full md:w-80 bg-slate-800 border-l border-slate-700 flex flex-col">
        
        {/* Visual Cast Selector */}
        <div className="p-4 border-b border-slate-700 bg-slate-800/50">
           <div className="flex items-center justify-between mb-3">
             <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">In This Scene</h4>
             <span className="text-[10px] text-slate-500 bg-slate-900 px-2 py-0.5 rounded-full">{characters.length} Available</span>
           </div>
           
           <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
              {characters.length === 0 ? (
                <p className="text-xs text-slate-500 italic w-full text-center py-2">No characters in issue cast.</p>
              ) : (
                characters.map(char => {
                  const isSelected = (panel.characterIds || []).includes(char.id);
                  const hasOverride = panel.characterOverrides && panel.characterOverrides[char.id];

                  return (
                    <div key={char.id} className="flex-shrink-0 flex flex-col items-center gap-1">
                       <button
                         onClick={() => toggleCharacterInScene(char.id)}
                         className={`
                           w-10 h-10 rounded-full border-2 overflow-hidden transition-all relative
                           ${isSelected ? 'border-yellow-400 ring-2 ring-yellow-400/20 grayscale-0' : 'border-slate-600 grayscale opacity-50 hover:opacity-100'}
                         `}
                         title={char.name}
                       >
                         <img src={char.imageUrl} className="w-full h-full object-cover" />
                         {isSelected && hasOverride && (
                           <div className="absolute bottom-0 right-0 w-3 h-3 bg-purple-500 border border-white rounded-full"></div>
                         )}
                       </button>
                       {isSelected && (
                         <button 
                           onClick={() => setActiveOverrideId(activeOverrideId === char.id ? null : char.id)}
                           className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${hasOverride ? 'bg-purple-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}
                         >
                           {hasOverride ? 'EDITED' : 'EDIT LOOK'}
                         </button>
                       )}
                    </div>
                  );
                })
              )}
           </div>

           {/* Active Costume Override Input */}
           {activeOverrideId && (
             <div className="mt-2 p-2 bg-slate-900 rounded border border-purple-500/30 animate-in fade-in slide-in-from-top-2">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] text-purple-400 font-bold uppercase">
                     {characters.find(c => c.id === activeOverrideId)?.name} Costume
                  </span>
                  <button onClick={() => setActiveOverrideId(null)} className="text-slate-500 hover:text-white">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                  </button>
                </div>
                <textarea 
                  value={(panel.characterOverrides && panel.characterOverrides[activeOverrideId]) || characters.find(c => c.id === activeOverrideId)?.description || ''}
                  onChange={(e) => updateCostumeOverride(activeOverrideId, e.target.value)}
                  className="w-full bg-slate-800 text-xs text-white p-2 rounded focus:outline-none focus:ring-1 focus:ring-purple-500 h-16 resize-none"
                  placeholder="Describe specific clothing for this panel..."
                />
             </div>
           )}
        </div>

        {/* Narrative Section */}
        <div className="flex-1 p-4 flex flex-col gap-2">
           <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Narration / Prompt</label>
              <button 
                onClick={handleSuggest}
                disabled={isSuggesting}
                className="text-[10px] bg-indigo-600 hover:bg-indigo-500 text-white px-2 py-1 rounded flex items-center gap-1 disabled:opacity-50"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>
                 {isSuggesting ? 'Thinking...' : 'AI Suggest'}
              </button>
           </div>
           
           <div className="bg-white p-3 border border-slate-300 shadow-sm flex-1 relative group">
              <div className="absolute top-0 left-0 w-full h-1 bg-slate-200"></div>
              <textarea
                value={panel.narration}
                onChange={(e) => onUpdate(panel.id, { narration: e.target.value })}
                placeholder="Describe the action..."
                className="w-full h-full bg-transparent text-black text-sm font-medium leading-relaxed resize-none outline-none handwritten"
                style={{ minHeight: '100px', fontSize: '1.1rem' }}
              />
              <div className="absolute bottom-1 right-1 pointer-events-none opacity-20">
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
              </div>
           </div>
        </div>

      </div>
    </div>
  );
};

export default ComicPanelItem;
