
import React, { useState, useRef } from 'react';
import { Character, Panel, ComicProject, AspectRatio, ReferenceType, Story } from './types';
import CharacterCard from './components/CharacterCard';
import ComicPanelItem from './components/ComicPanelItem';
import AddCharacterWizard from './components/AddCharacterWizard';
import { detectArtStyle } from './services/geminiService';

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
    id: Math.random().toString(36).substr(2, 9),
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
    title: 'MY COMIC PROJECT',
    characters: [],
    stories: [createNewStory(INITIAL_STORY_ID, 1)],
    activeStoryId: INITIAL_STORY_ID,
    aspectRatio: '16:9',
    referenceType: 'realistic',
    artStyle: 'American Comic Book (Modern)'
  });

  const [isAddingChar, setIsAddingChar] = useState(false);
  const [isDetectingStyle, setIsDetectingStyle] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'all' | 'issue'>('all');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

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
       if (!window.confirm("Start a new project? Any unsaved progress will be lost.")) {
         return;
       }
    }

    const newStoryId = Math.random().toString(36).substr(2, 9);
    const newProject: ComicProject = {
      id: Math.random().toString(36).substr(2, 9),
      title: 'NEW PROJECT',
      characters: [],
      stories: [createNewStory(newStoryId, 1)],
      activeStoryId: newStoryId,
      aspectRatio: '16:9',
      referenceType: 'realistic',
      artStyle: 'American Comic Book (Modern)'
    };
    setProject(newProject);
  };

  // --- Story Management ---

  const activeStory = project.stories.find(s => s.id === project.activeStoryId) || project.stories[0];

  const handleAddStory = () => {
    const newId = Math.random().toString(36).substr(2, 9);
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
        const hasPanel = story.panels.some(p => p.id === panelId);
        if (hasPanel) {
          return {
            ...story,
            panels: story.panels.map(p => p.id === panelId ? { ...p, ...updates } : p)
          };
        }
        return story;
      });
      return { ...prev, stories: newStories };
    });
  };

  const removePanel = (panelId: string) => {
    setProject(prev => {
      const newStories = prev.stories.map(story => {
        if (story.id === prev.activeStoryId) {
          return {
            ...story,
            panels: story.panels.filter(p => p.id !== panelId)
              .map((p, index) => ({ ...p, pageNumber: index + 1 })) // Renumber panels
          };
        }
        return story;
      });
      return { ...prev, stories: newStories };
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
  const sidebarCharacters = viewMode === 'all' ? project.characters : activeIssueCharacters;

  return (
    <div className="flex h-screen w-full bg-slate-950 text-slate-100 overflow-hidden font-sans">
      
      {/* --- MODALS --- */}
      {isAddingChar && (
        <AddCharacterWizard 
          onClose={() => setIsAddingChar(false)}
          onAdd={handleAddCharacter}
          projectArtStyle={project.artStyle}
          existingCharacters={project.characters} // Pass full cast for context-aware suggestions
        />
      )}

      <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept=".json" onChange={handleLoadProjectFile} />

      {isSidebarOpen && <div className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm md:hidden" onClick={() => setIsSidebarOpen(false)} />}

      <aside className={`
        fixed md:static inset-y-0 left-0 z-50 w-80 bg-slate-900 border-r border-slate-800 flex-shrink-0 flex flex-col transition-transform duration-300 ease-in-out shadow-2xl md:shadow-none
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        {/* Header & Controls Toolbar */}
        <div className="p-4 border-b border-slate-800 bg-slate-900 z-10">
          <div className="flex items-center justify-between mb-4">
             <div>
               <h1 className="comic-font text-3xl text-yellow-400 leading-none tracking-wide">COMIC AI<br/><span className="text-white">FORGE</span></h1>
             </div>
             {/* Toolbar */}
             <div className="flex bg-slate-800 rounded-lg p-1 gap-1">
               <button onClick={handleNewProject} className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded transition-colors" title="New Project">
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
               </button>
               <button onClick={handleSaveProject} className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded transition-colors" title="Save Project">
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
               </button>
               <button onClick={handleLoadProjectClick} className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded transition-colors" title="Load Project">
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
               </button>
             </div>
          </div>
          
          {/* Story Select */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <select 
                value={project.activeStoryId}
                onChange={(e) => setProject(prev => ({...prev, activeStoryId: e.target.value}))}
                className="w-full bg-slate-800 text-white text-sm font-bold rounded px-3 py-2 appearance-none focus:outline-none focus:ring-1 focus:ring-yellow-400 cursor-pointer"
              >
                {project.stories.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-slate-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
              </div>
            </div>
            <button onClick={handleAddStory} className="bg-yellow-400 hover:bg-yellow-300 text-black p-2 rounded font-bold" title="Add Issue">+</button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Character Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Characters</h2>
              <div className="flex bg-slate-800 rounded p-0.5 border border-slate-700">
                <button 
                  onClick={() => setViewMode('all')}
                  className={`px-3 py-1 text-[10px] font-bold rounded transition-colors ${viewMode === 'all' ? 'bg-slate-600 text-white' : 'text-slate-400 hover:text-slate-300'}`}
                >
                  ALL
                </button>
                <button 
                  onClick={() => setViewMode('issue')}
                  className={`px-3 py-1 text-[10px] font-bold rounded transition-colors ${viewMode === 'issue' ? 'bg-slate-600 text-white' : 'text-slate-400 hover:text-slate-300'}`}
                >
                  ISSUE
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {sidebarCharacters.length === 0 && viewMode === 'issue' && (
                 <div className="text-center p-4 border border-dashed border-slate-700 rounded text-slate-500 text-xs">
                   No cast in this issue.<br/>Toggle to "ALL" to add characters.
                 </div>
              )}

              {sidebarCharacters.map(char => {
                const isInIssue = (activeStory.activeCharacterIds || []).includes(char.id);
                return (
                  <div key={char.id} className="relative group bg-slate-800/50 rounded-lg p-2 border border-slate-800">
                    <CharacterCard character={char} onRemove={removeCharacter} onUpdate={updateCharacter} />
                    
                    {/* Explicit Add to Issue Toggle Bar */}
                    <div className="mt-2 pt-2 border-t border-slate-700">
                      <button
                        onClick={() => toggleCharacterInIssue(char.id)}
                        className={`
                          w-full py-1.5 px-3 rounded text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all
                          ${isInIssue 
                            ? 'bg-green-600/20 text-green-400 hover:bg-green-600/30 border border-green-600/50' 
                            : 'bg-slate-700 text-slate-400 hover:bg-slate-600 border border-slate-600'}
                        `}
                      >
                         {isInIssue ? (
                           <>
                             <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                             In Issue Cast
                           </>
                         ) : (
                           <>
                             <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z" clipRule="evenodd" /></svg>
                             Add to Issue
                           </>
                         )}
                      </button>
                    </div>
                  </div>
                );
              })}
              
              {!isAddingChar && viewMode === 'all' && (
                <button 
                  onClick={() => setIsAddingChar(true)}
                  className="w-full py-3 border border-dashed border-slate-700 rounded text-slate-500 hover:border-yellow-400 hover:text-yellow-400 transition-colors flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wide"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                  Add Character
                </button>
              )}
            </div>
          </div>

          {/* Style Configuration */}
          <div className="space-y-4 pt-4 border-t border-slate-800">
             <div className="space-y-2">
               <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Global Art Style</h3>
               
               <div className="flex bg-slate-800 rounded p-0.5 border border-slate-700 mb-2">
                 <button onClick={() => updateReferenceType('realistic')} className={`flex-1 py-1 text-[10px] font-bold rounded transition-colors ${project.referenceType === 'realistic' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'}`}>REALISTIC</button>
                 <button onClick={() => updateReferenceType('comic')} className={`flex-1 py-1 text-[10px] font-bold rounded transition-colors ${project.referenceType === 'comic' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'}`}>COMIC ART</button>
               </div>

               {project.referenceType === 'realistic' ? (
                  <select 
                    value={project.artStyle}
                    onChange={(e) => setProject(prev => ({ ...prev, artStyle: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-purple-500"
                  >
                    {ART_STYLE_PRESETS.map(style => <option key={style} value={style}>{style}</option>)}
                  </select>
               ) : (
                  <div className="space-y-2">
                    <textarea 
                      value={project.artStyle}
                      onChange={(e) => setProject(prev => ({ ...prev, artStyle: e.target.value }))}
                      placeholder="Describe art style..."
                      className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-2 text-xs text-slate-300 focus:outline-none focus:border-purple-500 h-16 resize-none"
                    />
                    <button 
                      onClick={() => performStyleDetection(project.characters)}
                      disabled={isDetectingStyle || project.characters.length === 0}
                      className="w-full bg-slate-700 hover:bg-slate-600 text-white text-[10px] font-bold py-1.5 rounded flex items-center justify-center gap-1"
                    >
                      {isDetectingStyle ? 'DETECTING...' : 'AUTO-DETECT STYLE'}
                    </button>
                  </div>
               )}
             </div>

             <button 
               onClick={handleExportSeries}
               className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-2 rounded shadow-lg transform active:scale-95 transition-all text-xs tracking-widest uppercase"
             >
               Export Issue
             </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 pointer-events-none -z-10"></div>
        <div className="absolute inset-0 halftone opacity-20 pointer-events-none -z-10"></div>

        <header className="md:hidden bg-slate-900 border-b border-slate-800 p-4 flex items-center justify-between z-40">
           <h1 className="comic-font text-xl text-yellow-400">COMIC AI FORGE</h1>
           <button onClick={() => setIsSidebarOpen(true)} className="text-yellow-400">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
           </button>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-5xl mx-auto space-y-8 pb-20">
            {/* Title Section */}
            <div className="text-center space-y-2 mb-12">
               <input 
                  className="bg-transparent border-none text-center text-4xl md:text-6xl font-black text-white uppercase tracking-tighter focus:outline-none w-full comic-font placeholder-slate-700"
                  value={project.title}
                  onChange={(e) => setProject(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="PROJECT TITLE"
                />
               <div className="flex items-center justify-center gap-2">
                 <span className="h-px w-8 bg-yellow-500"></span>
                 <input 
                    className="bg-transparent border-none text-center text-xl font-bold text-yellow-500 uppercase tracking-widest focus:outline-none w-64"
                    value={activeStory.title}
                    onChange={(e) => updateActiveStoryTitle(e.target.value)}
                    placeholder="ISSUE TITLE"
                  />
                 <span className="h-px w-8 bg-yellow-500"></span>
               </div>
            </div>

            <div className="space-y-16">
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

            <div className="py-20 flex flex-col items-center justify-center text-slate-600 gap-4">
              <p className="comic-font text-2xl uppercase opacity-50">To be continued...</p>
              <button 
                onClick={() => {
                   setProject(prev => {
                     const newStory = prev.stories.map(s => s.id === prev.activeStoryId 
                        ? { ...s, panels: [...s.panels, {
                             id: Math.random().toString(36).substr(2, 9),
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
                className="flex items-center gap-2 px-6 py-2 border-2 border-dashed border-slate-700 rounded-full hover:border-yellow-400 hover:text-yellow-400 transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                <span>ADD NEXT PANEL</span>
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;
