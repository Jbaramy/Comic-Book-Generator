
import React, { useState, useRef, useEffect } from 'react';
import { Character, Panel, ComicProject, AspectRatio, ReferenceType, Story } from './types';
import CharacterCard from './components/CharacterCard';
import ComicPanelItem from './components/ComicPanelItem';
import AddCharacterWizard from './components/AddCharacterWizard';
import CastManagerModal from './components/CastManagerModal';
import { detectArtStyle, getUsageStats } from './services/geminiService';

const ART_STYLE_PRESETS = [
  "American Comic Book (Modern)",
  "Classic Superhero (Silver Age)",
  "Japanese Manga (Black & White)",
  "Anime (Vibrant)",
  "Franco-Belgian (Tintin style)",
  "Noir / Sin City style",
  "3D Pixar Style",
  "Oil Painting",
  "Cyberpunk / Neon"
];

const INITIAL_STORY_ID = 'story-1';

const createNewStory = (id: string, number: number): Story => ({
  id,
  title: `Issue #${number}`,
  activeCharacterIds: [],
  panels: Array.from({ length: 3 }, (_, i) => ({
    id: `panel-${Math.random().toString(36).substr(2, 9)}`, // Prefix IDs for clarity
    pageNumber: i + 1,
    narration: '',
    prompt: '',
    imageUrl: null,
    characterIds: [],
    characterOverrides: {},
    status: 'idle' as const
  }))
});

const App: React.FC = () => {
  const [project, setProject] = useState<ComicProject>({
    id: 'default',
    title: 'UNTITLED PROJECT',
    characters: [],
    stories: [createNewStory(INITIAL_STORY_ID, 1)],
    activeStoryId: INITIAL_STORY_ID,
    aspectRatio: '16:9',
    referenceType: 'realistic',
    artStyle: 'American Comic Book (Modern)'
  });

  const [isAddingChar, setIsAddingChar] = useState(false);
  const [isCastManagerOpen, setIsCastManagerOpen] = useState(false);
  const [isDetectingStyle, setIsDetectingStyle] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [dailyUsage, setDailyUsage] = useState(0);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Initial fetch
    setDailyUsage(getUsageStats());

    // Listen for updates from service
    const handleUsageUpdate = () => {
      setDailyUsage(getUsageStats());
    };

    window.addEventListener('usage_updated', handleUsageUpdate);
    return () => window.removeEventListener('usage_updated', handleUsageUpdate);
  }, []);

  // --- Project Management ---

  const handleSaveProject = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(project));
    const link = document.createElement('a');
    link.href = dataStr;
    link.download = `${project.title.replace(/\s+/g, '_')}_project.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleLoadProjectClick = () => {
    fileInputRef.current?.click();
  };

  const handleLoadProjectFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      try {
        const loadedProject = JSON.parse(content);
        if (loadedProject.stories && loadedProject.characters && loadedProject.activeStoryId) {
          setProject(loadedProject);
        } else {
          alert("Invalid project file format.");
        }
      } catch (error) {
        console.error("Failed to parse project file", error);
        alert("Failed to load project. File might be corrupted.");
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleNewProject = () => {
    const hasWork = project.characters.length > 0 || project.stories.some(s => s.panels.some(p => p.imageUrl));
    if (hasWork) {
       if (!window.confirm("RESET ENTIRE PROJECT? All characters, issues, and generated art will be permanently deleted.")) {
         return;
       }
    }

    const newStoryId = `story-${Math.random().toString(36).substr(2, 9)}`;
    const newProject: ComicProject = {
      id: `project-${Math.random().toString(36).substr(2, 9)}`,
      title: 'UNTITLED PROJECT',
      characters: [],
      stories: [createNewStory(newStoryId, 1)],
      activeStoryId: newStoryId,
      aspectRatio: '16:9',
      referenceType: 'realistic',
      artStyle: 'American Comic Book (Modern)'
    };
    
    // Explicitly update state to clear everything
    setProject(newProject);
    
    // Reset local state helpers
    setIsAddingChar(false);
    setIsCastManagerOpen(false);
    setIsDetectingStyle(false);
  };

  // --- Story Management ---

  const activeStory = project.stories.find(s => s.id === project.activeStoryId) || project.stories[0];

  const handleAddStory = () => {
    const newId = `story-${Math.random().toString(36).substr(2, 9)}`;
    const newStory = createNewStory(newId, project.stories.length + 1);
    setProject(prev => ({
      ...prev,
      stories: [...prev.stories, newStory],
      activeStoryId: newId
    }));
  };

  const updateActiveStoryTitle = (newTitle: string) => {
    setProject(prev => ({
      ...prev,
      stories: prev.stories.map(s => s.id === prev.activeStoryId ? { ...s, title: newTitle } : s)
    }));
  };

  // --- Character Management ---

  const handleAddCharacter = async (char: Character) => {
    if (project.characters.some(c => c.name.toLowerCase() === char.name.toLowerCase())) {
      alert(`A character named "${char.name}" already exists.`);
      return;
    }

    setProject(prev => ({ 
      ...prev, 
      characters: [...prev.characters, char],
      stories: prev.stories.map(s => 
        s.id === prev.activeStoryId 
          ? { ...s, activeCharacterIds: [...(s.activeCharacterIds || []), char.id] }
          : s
      )
    }));

    if (project.referenceType === 'comic' && project.characters.length === 0) {
      await performStyleDetection([char]);
    }
  };

  const removeCharacter = (id: string) => {
    setProject(prev => ({ ...prev, characters: prev.characters.filter(c => c.id !== id) }));
  };

  const updateCharacter = (id: string, updates: Partial<Character>) => {
    setProject(prev => ({
      ...prev,
      characters: prev.characters.map(c => c.id === id ? { ...c, ...updates } : c)
    }));
  };

  const toggleCharacterInIssue = (charId: string) => {
    setProject(prev => {
      const story = prev.stories.find(s => s.id === prev.activeStoryId);
      if (!story) return prev;

      const currentIds = story.activeCharacterIds || [];
      const newIds = currentIds.includes(charId) 
        ? currentIds.filter(id => id !== charId) 
        : [...currentIds, charId];

      return {
        ...prev,
        stories: prev.stories.map(s => s.id === prev.activeStoryId ? { ...s, activeCharacterIds: newIds } : s)
      };
    });
  };

  // --- Panel Management ---

  const updatePanel = (panelId: string, updates: Partial<Panel>) => {
    setProject(prev => {
      const newStories = prev.stories.map(story => {
        const hasPanel = story.panels.some(p => String(p.id) === String(panelId));
        if (hasPanel) {
          return {
            ...story,
            panels: story.panels.map(p => String(p.id) === String(panelId) ? { ...p, ...updates } : p)
          };
        }
        return story;
      });
      return { ...prev, stories: newStories };
    });
  };

  const removePanel = (panelId: string) => {
    console.log("Requesting deletion of panel:", panelId);
    setProject(prev => {
      const newStories = prev.stories.map(story => {
        // Find if the panel exists in this story by converting both IDs to strings for robust comparison
        const panelExists = story.panels.some(p => String(p.id) === String(panelId));
        
        if (panelExists) {
          const filteredPanels = story.panels.filter(p => String(p.id) !== String(panelId));
          // Renumber remaining panels to maintain sequence
          const renumberedPanels = filteredPanels.map((p, idx) => ({
             ...p,
             pageNumber: idx + 1
          }));
          return {
            ...story,
            panels: renumberedPanels
          };
        }
        return story;
      });
      
      return {
        ...prev,
        stories: newStories
      };
    });
  };

  const performStyleDetection = async (chars: Character[]) => {
    if (chars.length === 0) return;
    setIsDetectingStyle(true);
    try {
      const style = await detectArtStyle(chars);
      setProject(prev => ({ ...prev, artStyle: style }));
    } catch (error) {
      console.error("Failed to detect style", error);
    } finally {
      setIsDetectingStyle(false);
    }
  };

  const updateReferenceType = (type: ReferenceType) => {
    setProject(prev => ({ 
      ...prev, 
      referenceType: type,
      artStyle: type === 'realistic' ? ART_STYLE_PRESETS[0] : (prev.characters.length > 0 ? 'Detecting style...' : '')
    }));

    if (type === 'comic' && project.characters.length > 0) {
      performStyleDetection(project.characters);
    }
  };

  const handleExportSeries = () => {
    if (activeStory.panels.every(p => !p.imageUrl)) {
      alert("No panels generated yet!");
      return;
    }
    const htmlContent = `<!DOCTYPE html><html><head><title>${project.title}</title><style>body{font-family:sans-serif;background:#1a1a1a;color:white;text-align:center;padding:20px}.comic-page{max-width:800px;margin:0 auto;display:flex;flex-direction:column;gap:20px}.panel-container{position:relative;border:4px solid black;margin-bottom:20px}img{width:100%;display:block}.narration{background:white;color:black;padding:15px;text-align:left;font-weight:bold;font-family:'Courier New',Courier,monospace;border-top:4px solid black;font-size:1.2em}</style></head><body><h1>${project.title}</h1><h2>${activeStory.title}</h2><div class="comic-page">${activeStory.panels.filter(p=>p.imageUrl).map(p=>`<div class="panel-container"><img src="${p.imageUrl}"/><div class="narration">${p.narration}</div></div>`).join('')}</div></body></html>`;
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${project.title}_${activeStory.title}.html`.replace(/\s+/g, '_');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const activeIssueCharacters = project.characters.filter(c => 
    (activeStory.activeCharacterIds || []).includes(c.id)
  );

  return (
    <div className="flex h-screen w-full bg-slate-950 text-slate-100 overflow-hidden font-sans selection:bg-yellow-500/30">
      
      {/* --- MODALS --- */}
      {isAddingChar && (
        <AddCharacterWizard 
          onClose={() => setIsAddingChar(false)}
          onAdd={handleAddCharacter}
          projectArtStyle={project.artStyle}
          existingCharacters={project.characters} 
        />
      )}

      {isCastManagerOpen && (
        <CastManagerModal 
          onClose={() => setIsCastManagerOpen(false)}
          onAddNew={() => {
            setIsCastManagerOpen(false);
            setIsAddingChar(true);
          }}
          characters={project.characters}
          activeCharacterIds={activeStory.activeCharacterIds || []}
          onToggleCharacter={toggleCharacterInIssue}
          onRemoveCharacter={removeCharacter}
          onUpdateCharacter={updateCharacter}
        />
      )}

      <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept=".json" onChange={handleLoadProjectFile} />

      {isSidebarOpen && <div className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm md:hidden" onClick={() => setIsSidebarOpen(false)} />}

      <aside className={`
        fixed md:static inset-y-0 left-0 z-50 w-80 bg-slate-900/90 backdrop-blur-xl border-r border-white/5 flex-shrink-0 flex flex-col transition-transform duration-300 ease-in-out shadow-2xl md:shadow-none
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        {/* Header & Controls Toolbar */}
        <div className="p-5 border-b border-white/5 space-y-4">
          <div className="flex items-center justify-between">
             <div className="flex flex-col">
               <h1 className="display-font text-2xl font-black text-white leading-none tracking-tight">COMIC<span className="text-yellow-400">AI</span></h1>
               <span className="text-[10px] font-semibold text-slate-500 tracking-widest uppercase">Visual Storytelling</span>
             </div>
             {/* Toolbar */}
             <div className="flex bg-slate-800/50 rounded-lg p-1 gap-1 border border-white/5">
               <button onClick={handleNewProject} className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded transition-colors" title="New Project (Reset Everything)">
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
               </button>
               <button onClick={handleSaveProject} className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded transition-colors" title="Save Project">
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
               </button>
               <button onClick={handleLoadProjectClick} className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded transition-colors" title="Load Project">
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
               </button>
             </div>
          </div>
          
          {/* Usage Tracker */}
          <div className="bg-slate-800/50 rounded-lg p-3 border border-white/5 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
               <span>Generations Today</span>
               <span className="text-white">{dailyUsage}</span>
            </div>
            <div className="h-1.5 w-full bg-slate-700 rounded-full overflow-hidden">
               <div 
                 className={`h-full rounded-full transition-all duration-500 ${dailyUsage > 50 ? 'bg-red-500' : 'bg-green-500'}`}
                 style={{ width: `${Math.min((dailyUsage / 100) * 100, 100)}%` }}
               ></div>
            </div>
            <p className="text-[9px] text-slate-500">Free tier soft limit indicator (100)</p>
          </div>
          
          {/* Story Select */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 group">
              <select 
                value={project.activeStoryId}
                onChange={(e) => setProject(prev => ({...prev, activeStoryId: e.target.value}))}
                className="w-full bg-slate-800/50 text-white text-sm font-medium rounded-lg px-3 py-2.5 appearance-none focus:outline-none focus:ring-2 focus:ring-yellow-400/50 border border-white/5 transition-all hover:bg-slate-800"
              >
                {project.stories.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none group-hover:text-yellow-400 transition-colors text-slate-500">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
              </div>
            </div>
            <button onClick={handleAddStory} className="bg-yellow-400 hover:bg-yellow-300 text-black p-2.5 rounded-lg font-bold shadow-lg shadow-yellow-400/20 transition-all hover:scale-105" title="Add Issue">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                </svg>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-8 scrollbar-hide">
          {/* Character Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Issue Cast</h2>
              <span className="text-[10px] text-slate-500 bg-white/5 px-2 py-0.5 rounded-full">{activeIssueCharacters.length} active</span>
            </div>

            <div className="space-y-3">
              {activeIssueCharacters.length === 0 && (
                 <div className="text-center p-6 border border-dashed border-white/10 rounded-xl bg-white/5">
                   <p className="text-slate-400 text-xs mb-2">No characters in this issue.</p>
                 </div>
              )}

              {activeIssueCharacters.map(char => {
                return (
                  <div key={char.id} className="relative group bg-white/5 hover:bg-white/10 rounded-xl p-2.5 border border-white/5 transition-all hover:border-white/10">
                    <CharacterCard character={char} onRemove={removeCharacter} onUpdate={updateCharacter} />
                  </div>
                );
              })}
              
              <button 
                onClick={() => setIsCastManagerOpen(true)}
                className="w-full py-3 border border-dashed border-white/10 hover:border-yellow-400/50 rounded-xl text-slate-400 hover:text-yellow-400 bg-white/5 hover:bg-yellow-400/5 transition-all flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider shadow-sm hover:shadow-lg hover:shadow-yellow-500/10"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                Manage Cast
              </button>
            </div>
          </div>

          {/* Style Configuration */}
          <div className="space-y-6 pt-4 border-t border-white/5">
             
             {/* Aspect Ratio Selector */}
             <div className="space-y-3">
               <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Canvas Format</h3>
               <div className="relative">
                 <select
                   value={project.aspectRatio}
                   onChange={(e) => setProject(prev => ({ ...prev, aspectRatio: e.target.value as AspectRatio }))}
                   className="w-full bg-slate-800/50 border border-white/10 rounded-lg px-3 py-2.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 appearance-none transition-all hover:bg-slate-800"
                 >
                   <option value="16:9">Landscape (16:9) - Cinematic</option>
                   <option value="9:16">Portrait (9:16) - Mobile/Shorts</option>
                   <option value="1:1">Square (1:1) - Classic</option>
                   <option value="4:3">TV Standard (4:3)</option>
                   <option value="3:4">Portrait Standard (3:4)</option>
                 </select>
                 <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                 </div>
               </div>
             </div>

             <div className="space-y-3">
               <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Global Art Direction</h3>
               
               <div className="flex bg-slate-800/50 rounded-lg p-1 border border-white/5 mb-2">
                 <button onClick={() => updateReferenceType('realistic')} className={`flex-1 py-1.5 text-[10px] font-bold rounded-md transition-all ${project.referenceType === 'realistic' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20' : 'text-slate-400 hover:text-white'}`}>REALISTIC</button>
                 <button onClick={() => updateReferenceType('comic')} className={`flex-1 py-1.5 text-[10px] font-bold rounded-md transition-all ${project.referenceType === 'comic' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20' : 'text-slate-400 hover:text-white'}`}>COMIC ART</button>
               </div>

               {project.referenceType === 'realistic' ? (
                  <div className="relative">
                      <select 
                        value={project.artStyle}
                        onChange={(e) => setProject(prev => ({ ...prev, artStyle: e.target.value }))}
                        className="w-full bg-slate-800/50 border border-white/10 rounded-lg px-3 py-2.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 appearance-none"
                      >
                        {ART_STYLE_PRESETS.map(style => <option key={style} value={style}>{style}</option>)}
                      </select>
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                      </div>
                  </div>
               ) : (
                  <div className="space-y-2">
                    <textarea 
                      value={project.artStyle}
                      onChange={(e) => setProject(prev => ({ ...prev, artStyle: e.target.value }))}
                      placeholder="Describe art style..."
                      className="w-full bg-slate-800/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 h-20 resize-none"
                    />
                    <button 
                      onClick={() => performStyleDetection(project.characters)}
                      disabled={isDetectingStyle || project.characters.length === 0}
                      className="w-full bg-slate-700 hover:bg-slate-600 text-white text-[10px] font-bold py-2 rounded-lg flex items-center justify-center gap-2 transition-all"
                    >
                      {isDetectingStyle ? (
                        <>
                          <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          DETECTING...
                        </>
                      ) : (
                        'AUTO-DETECT STYLE'
                      )}
                    </button>
                  </div>
               )}
             </div>

             <button 
               onClick={handleExportSeries}
               className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-3 rounded-xl shadow-lg shadow-indigo-500/20 transform active:scale-[0.98] transition-all text-xs tracking-widest uppercase flex items-center justify-center gap-2"
             >
               <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
               Export Issue
             </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black pointer-events-none -z-10"></div>
        <div className="absolute inset-0 halftone opacity-10 pointer-events-none -z-10"></div>

        <header className="md:hidden bg-slate-900/80 backdrop-blur-md border-b border-white/5 p-4 flex items-center justify-between z-40 sticky top-0">
           <h1 className="display-font text-lg font-black text-white">COMIC<span className="text-yellow-400">AI</span></h1>
           <button onClick={() => setIsSidebarOpen(true)} className="text-white p-2">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
           </button>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-10 scroll-smooth">
          <div className="max-w-6xl mx-auto space-y-12 pb-24">
            {/* Title Section */}
            <div className="text-center space-y-4 mb-16 pt-8">
               <input 
                  className="bg-transparent border-none text-center text-5xl md:text-7xl font-black text-transparent bg-clip-text bg-gradient-to-b from-white to-slate-400 uppercase tracking-tight focus:outline-none w-full display-font placeholder-slate-800"
                  value={project.title}
                  onChange={(e) => setProject(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="PROJECT TITLE"
                />
               <div className="flex items-center justify-center gap-4">
                 <span className="h-px w-12 bg-gradient-to-r from-transparent to-yellow-500/50"></span>
                 <input 
                    className="bg-transparent border-none text-center text-lg md:text-xl font-bold text-yellow-400 uppercase tracking-[0.2em] focus:outline-none w-64"
                    value={activeStory.title}
                    onChange={(e) => updateActiveStoryTitle(e.target.value)}
                    placeholder="ISSUE TITLE"
                  />
                 <span className="h-px w-12 bg-gradient-to-l from-transparent to-yellow-500/50"></span>
               </div>
            </div>

            <div className="space-y-20">
              {activeStory.panels.map(panel => (
                <ComicPanelItem 
                  key={panel.id} 
                  panel={panel} 
                  characters={activeIssueCharacters}
                  aspectRatio={project.aspectRatio}
                  projectTitle={project.title}
                  artStyle={project.artStyle}
                  onUpdate={updatePanel}
                  onDelete={removePanel}
                />
              ))}
            </div>

            <div className="py-20 flex flex-col items-center justify-center gap-6">
              <div className="w-px h-16 bg-gradient-to-b from-slate-800 to-transparent"></div>
              <button 
                onClick={() => {
                   setProject(prev => {
                     const newStory = prev.stories.map(s => s.id === prev.activeStoryId 
                        ? { ...s, panels: [...s.panels, {
                             id: `panel-${Math.random().toString(36).substr(2, 9)}`,
                             pageNumber: s.panels.length + 1,
                             narration: '',
                             prompt: '',
                             imageUrl: null,
                             characterIds: [],
                             characterOverrides: {},
                             status: 'idle' as const
                           }]}
                        : s
                     );
                     return { ...prev, stories: newStory };
                   })
                }}
                className="group relative flex items-center gap-3 px-8 py-4 bg-slate-900/50 hover:bg-slate-800 border border-white/10 hover:border-yellow-400/50 rounded-2xl transition-all hover:scale-105 hover:shadow-2xl hover:shadow-yellow-400/10"
              >
                <div className="bg-yellow-400 rounded-full p-1 text-black">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                </div>
                <span className="font-bold text-slate-300 group-hover:text-white tracking-wide">ADD NEXT PANEL</span>
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;
