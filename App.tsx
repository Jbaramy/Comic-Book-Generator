
import React, { useState, useRef, useEffect } from 'react';
import { Character, Panel, ComicProject, AspectRatio, ReferenceType, Story } from './types.ts';
import CharacterCard from './components/CharacterCard.tsx';
import ComicPanelItem from './components/ComicPanelItem.tsx';
import AddCharacterWizard from './components/AddCharacterWizard.tsx';
import CastManagerModal from './components/CastManagerModal.tsx';
import { detectArtStyle, getUsageStats } from './services/geminiService.ts';

const ART_STYLE_PRESETS = [
  "American Comic Book (Modern)",
  "Japanese Manga (Black & White)",
  "Anime (Vibrant)",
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
    id: `panel-${Math.random().toString(36).substring(2, 9)}`,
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
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [dailyUsage, setDailyUsage] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDailyUsage(getUsageStats());
    const handleUsageUpdate = () => setDailyUsage(getUsageStats());
    window.addEventListener('usage_updated', handleUsageUpdate);
    return () => window.removeEventListener('usage_updated', handleUsageUpdate);
  }, []);

  const closeSidebarOnMobile = () => {
    if (window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
  };

  const handleResetProject = () => {
    if (window.confirm("RESET ENTIRE PROJECT? This will permanently delete all characters, art, and issues.")) {
      const newStoryId = `story-${Math.random().toString(36).substring(2, 9)}`;
      setProject({
        id: `project-${Math.random().toString(36).substring(2, 9)}`,
        title: 'UNTITLED PROJECT',
        characters: [],
        stories: [createNewStory(newStoryId, 1)],
        activeStoryId: newStoryId,
        aspectRatio: '16:9',
        referenceType: 'realistic',
        artStyle: 'American Comic Book (Modern)'
      });
      setIsAddingChar(false);
      setIsCastManagerOpen(false);
      closeSidebarOnMobile();
    }
  };

  const handleSaveProject = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(project));
    const link = document.createElement('a');
    link.href = dataStr;
    link.download = `${project.title.replace(/\s+/g, '_')}_project.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleLoadProjectFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const loaded = JSON.parse(e.target?.result as string);
        if (loaded.stories) setProject(loaded);
      } catch (err) { alert("Invalid file"); }
    };
    reader.readAsText(file);
  };

  const activeStory = project.stories.find(s => s.id === project.activeStoryId) || project.stories[0];

  const handleAddStory = () => {
    const newId = `story-${Math.random().toString(36).substring(2, 9)}`;
    setProject(prev => ({
      ...prev,
      stories: [...prev.stories, createNewStory(newId, prev.stories.length + 1)],
      activeStoryId: newId
    }));
  };

  const updateActiveStoryTitle = (t: string) => setProject(prev => ({
    ...prev, stories: prev.stories.map(s => s.id === prev.activeStoryId ? { ...s, title: t } : s)
  }));

  const handleAddCharacter = async (char: Character) => {
    setProject(prev => ({ 
      ...prev, 
      characters: [...prev.characters, char],
      stories: prev.stories.map(s => s.id === prev.activeStoryId ? { ...s, activeCharacterIds: [...s.activeCharacterIds, char.id] } : s)
    }));
  };

  const removeCharacter = (id: string) => setProject(prev => ({ ...prev, characters: prev.characters.filter(c => c.id !== id) }));
  const updateCharacter = (id: string, up: any) => setProject(prev => ({ ...prev, characters: prev.characters.map(c => c.id === id ? { ...c, ...up } : c) }));

  const toggleCharacterInIssue = (charId: string) => {
    setProject(prev => {
      const story = prev.stories.find(s => s.id === prev.activeStoryId);
      if (!story) return prev;
      const newIds = story.activeCharacterIds.includes(charId) ? story.activeCharacterIds.filter(i => i !== charId) : [...story.activeCharacterIds, charId];
      return { ...prev, stories: prev.stories.map(s => s.id === prev.activeStoryId ? { ...s, activeCharacterIds: newIds } : s) };
    });
  };

  const updatePanel = (pid: string, up: any) => setProject(prev => ({
    ...prev, stories: prev.stories.map(s => ({
      ...s, panels: s.panels.map(p => String(p.id) === String(pid) ? { ...p, ...up } : p)
    }))
  }));

  const removePanel = (pid: string) => {
    setProject(prev => ({
      ...prev, stories: prev.stories.map(s => {
        if (!s.panels.some(p => String(p.id) === String(pid))) return s;
        const filtered = s.panels.filter(p => String(p.id) !== String(pid));
        return { ...s, panels: filtered.map((p, i) => ({ ...p, pageNumber: i + 1 })) };
      })
    }));
  };

  const activeIssueCharacters = project.characters.filter(c => activeStory.activeCharacterIds.includes(c.id));

  return (
    <div className="flex h-screen w-full bg-slate-950 text-slate-100 overflow-hidden font-sans">
      {/* Modals */}
      {isAddingChar && <AddCharacterWizard onClose={() => setIsAddingChar(false)} onAdd={handleAddCharacter} projectArtStyle={project.artStyle} existingCharacters={project.characters} />}
      {isCastManagerOpen && <CastManagerModal onClose={() => setIsCastManagerOpen(false)} onAddNew={() => { setIsCastManagerOpen(false); setIsAddingChar(true); }} characters={project.characters} activeCharacterIds={activeStory.activeCharacterIds} onToggleCharacter={toggleCharacterInIssue} onRemoveCharacter={removeCharacter} onUpdateCharacter={updateCharacter} />}
      
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm md:hidden" 
          onClick={() => setIsSidebarOpen(false)} 
        />
      )}

      <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept=".json" onChange={handleLoadProjectFile} />

      {/* Side Panel */}
      <aside className={`
        fixed md:static inset-y-0 left-0 z-50 w-80 bg-slate-900 border-r border-white/5 flex flex-col transition-transform duration-300 ease-in-out
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <div className="p-5 border-b border-white/5 space-y-4 relative">
          {/* Mobile Close Button */}
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="md:hidden absolute top-4 right-4 text-slate-400 hover:text-white"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <div className="flex items-center justify-between">
            <h1 className="display-font text-2xl font-black text-white uppercase tracking-tight">COMIC<span className="text-yellow-400">AI</span></h1>
            <div className="flex gap-1">
              <button onClick={handleSaveProject} className="p-1.5 text-slate-400 hover:text-white bg-white/5 rounded" title="Save">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
              </button>
              <button onClick={() => fileInputRef.current?.click()} className="p-1.5 text-slate-400 hover:text-white bg-white/5 rounded" title="Load">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
              </button>
            </div>
          </div>
          
          <button 
            onClick={handleResetProject} 
            className="w-full py-2 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white border border-red-500/20 rounded-lg text-[10px] font-black tracking-widest uppercase transition-all"
          >
            RESET PROJECT
          </button>

          <div className="bg-slate-800/50 rounded-lg p-3 border border-white/5">
            <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase">
              <span>Usage Today</span>
              <span className="text-white">{dailyUsage}</span>
            </div>
            <div className="h-1 w-full bg-slate-700 mt-2 rounded-full overflow-hidden">
              <div className="h-full bg-yellow-400 transition-all" style={{ width: `${Math.min(dailyUsage, 100)}%` }}></div>
            </div>
          </div>

          <div className="flex gap-2">
            <select 
              value={project.activeStoryId}
              onChange={(e) => setProject(prev => ({...prev, activeStoryId: e.target.value}))}
              className="flex-1 bg-slate-800 text-white text-xs rounded-lg px-3 py-2 border border-white/10 outline-none"
            >
              {project.stories.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
            <button onClick={handleAddStory} className="bg-yellow-400 text-black px-2 rounded-lg font-bold hover:bg-yellow-300 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" /></svg>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-8 scrollbar-hide">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Issue Cast</h2>
              <button 
                onClick={() => {
                  setIsCastManagerOpen(true);
                  closeSidebarOnMobile();
                }} 
                className="text-[10px] text-yellow-400 font-bold hover:underline"
              >
                Manage
              </button>
            </div>
            <div className="space-y-3">
              {activeIssueCharacters.map(char => (
                <div key={char.id} className="bg-white/5 rounded-xl p-2 border border-white/5">
                  <CharacterCard character={char} onRemove={removeCharacter} onUpdate={updateCharacter} compact />
                </div>
              ))}
              <button 
                onClick={() => {
                  setIsCastManagerOpen(true);
                  closeSidebarOnMobile();
                }} 
                className="w-full py-3 border border-dashed border-white/10 rounded-xl text-slate-400 hover:text-white text-[10px] uppercase font-bold tracking-widest bg-white/5 hover:bg-white/10 transition-all"
              >
                Add Cast Member
              </button>
            </div>
          </div>
          
          <div className="space-y-4 pt-4 border-t border-white/5">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Global Style</label>
              <select 
                value={project.artStyle} 
                onChange={(e) => setProject(prev => ({ ...prev, artStyle: e.target.value }))}
                className="w-full bg-slate-800 text-white text-xs rounded-lg p-2 border border-white/10 outline-none"
              >
                {ART_STYLE_PRESETS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto relative flex flex-col">
        {/* Mobile Sticky Header */}
        <header className="md:hidden sticky top-0 z-30 bg-slate-900/90 backdrop-blur-md border-b border-white/5 p-4 flex items-center justify-between">
          <h1 className="display-font text-lg font-black text-white uppercase tracking-tight">COMIC<span className="text-yellow-400">AI</span></h1>
          <button 
            onClick={() => setIsSidebarOpen(true)}
            className="text-white p-1 hover:bg-white/10 rounded transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </header>

        <div className="flex-1 relative">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black pointer-events-none -z-10"></div>
          <div className="max-w-4xl mx-auto p-4 md:p-10 space-y-12 md:space-y-16 pb-32">
            <div className="text-center space-y-2 md:space-y-4 pt-4">
              <input 
                className="bg-transparent border-none text-center text-4xl md:text-6xl font-black text-white uppercase focus:outline-none w-full display-font"
                value={project.title}
                onChange={(e) => setProject(prev => ({ ...prev, title: e.target.value }))}
              />
              <input 
                className="bg-transparent border-none text-center text-base md:text-xl font-bold text-yellow-400 uppercase tracking-[0.2em] focus:outline-none w-full"
                value={activeStory.title}
                onChange={(e) => updateActiveStoryTitle(e.target.value)}
              />
            </div>

            <div className="space-y-12 md:space-y-16">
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

            <button 
              onClick={() => {
                setProject(prev => ({
                  ...prev, stories: prev.stories.map(s => s.id === prev.activeStoryId ? {
                    ...s, panels: [...s.panels, {
                      id: `panel-${Math.random().toString(36).substring(2, 9)}`,
                      pageNumber: s.panels.length + 1,
                      narration: '', prompt: '', imageUrl: null, characterIds: [], characterOverrides: {}, status: 'idle'
                    }]
                  } : s)
                }));
              }}
              className="w-full py-6 md:py-8 border-2 border-dashed border-white/10 rounded-2xl md:rounded-3xl text-slate-500 hover:text-white hover:border-white/20 hover:bg-white/5 transition-all font-bold tracking-widest uppercase text-xs md:text-base"
            >
              Add Next Panel
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;
