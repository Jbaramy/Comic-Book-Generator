
import React, { useState, useRef, useEffect } from 'react';
import { Character, Panel, ComicProject, AspectRatio, ReferenceType, Story } from './types.ts';
import CharacterCard from './components/CharacterCard.tsx';
import ComicPanelItem from './components/ComicPanelItem.tsx';
import AddCharacterWizard from './components/AddCharacterWizard.tsx';
import CastManagerModal from './components/CastManagerModal.tsx';
import SaveProjectModal from './components/SaveProjectModal.tsx';
import UserSettingsModal from './components/UserSettingsModal.tsx';
import { getUsageStats } from './services/geminiService.ts';

const ART_STYLE_PRESETS = [
  "Modern Cinematic Comic",
  "Classic Manga (Ink)",
  "Lush Digital Painting",
  "Cyberpunk Neon Noir",
  "Stylized 3D Animation",
  "Vintage Newspaper Strip"
];

const INITIAL_STORY_ID = 'story-1';

// Initialize with undefined aspectRatio so it inherits from project default
const createNewStory = (id: string, number: number): Story => ({
  id,
  title: `ACT ${number}`,
  actPremise: '',
  activeCharacterIds: [],
  panels: Array.from({ length: 3 }, (_, i) => ({
    id: `panel-${Math.random().toString(36).substring(2, 9)}`,
    pageNumber: i + 1,
    narration: '',
    prompt: '',
    imageUrl: null,
    characterIds: [],
    characterOverrides: {},
    status: 'idle' as const,
    aspectRatio: undefined // Inherits from project.aspectRatio
  }))
});

const Logo = () => (
  <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-violet-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20 text-white relative overflow-hidden group">
    <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 relative z-10" viewBox="0 0 24 24" fill="currentColor">
       <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM9 11H7V9h2v2zm4 0h-2V9h2v2zm4 0h-2V9h2v2z"/>
    </svg>
  </div>
);

const App: React.FC = () => {
  const [project, setProject] = useState<ComicProject>({
    id: 'default',
    title: 'THE UNTITLED SAGA',
    characters: [],
    stories: [createNewStory(INITIAL_STORY_ID, 1)],
    activeStoryId: INITIAL_STORY_ID,
    aspectRatio: '16:9',
    referenceType: 'realistic',
    artStyle: 'Modern Cinematic Comic',
    isProMode: false
  });

  const [isAddingChar, setIsAddingChar] = useState(false);
  const [isCastManagerOpen, setIsCastManagerOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [dailyUsage, setDailyUsage] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDailyUsage(getUsageStats());
    const handleUsageUpdate = () => setDailyUsage(getUsageStats());
    window.addEventListener('usage_updated', handleUsageUpdate);
    return () => window.removeEventListener('usage_updated', handleUsageUpdate);
  }, []);

  const closeSidebar = () => setIsSidebarOpen(false);

  // --- Save / Load Logic ---
  const handleOpenSaveModal = () => {
    setIsSaveModalOpen(true);
  };

  const handleConfirmSave = (filename: string) => {
    const safeName = filename.trim() || "untitled_project";
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(project));
    const link = document.createElement('a');
    link.href = dataStr;
    link.download = `${safeName.replace(/\s+/g, '_')}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setIsSaveModalOpen(false);
  };

  const handleLoadProjectFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const loaded = JSON.parse(e.target?.result as string);
        if (loaded.stories) {
           setProject(loaded);
           alert("Project loaded successfully.");
        }
      } catch (err) { alert("Invalid project file"); }
    };
    reader.readAsText(file);
    // Reset input so same file can be selected again
    event.target.value = '';
  };

  const handleResetProject = () => {
    if (window.confirm("ERASE STUDIO? This will delete all project data.")) {
      const newStoryId = `story-${Math.random().toString(36).substring(2, 9)}`;
      setProject({
        id: `project-${Math.random().toString(36).substring(2, 9)}`,
        title: 'THE UNTITLED SAGA',
        characters: [],
        stories: [createNewStory(newStoryId, 1)],
        activeStoryId: newStoryId,
        aspectRatio: '16:9',
        referenceType: 'realistic',
        artStyle: 'Modern Cinematic Comic',
        isProMode: false
      });
      closeSidebar();
    }
  };

  const activeStory = project.stories.find(s => s.id === project.activeStoryId) || project.stories[0];

  const updateActiveStoryTitle = (t: string) => setProject(prev => ({
    ...prev, stories: prev.stories.map(s => s.id === prev.activeStoryId ? { ...s, title: t } : s)
  }));

  const updateActiveStoryPremise = (p: string) => setProject(prev => ({
    ...prev, stories: prev.stories.map(s => s.id === prev.activeStoryId ? { ...s, actPremise: p } : s)
  }));

  const handleAddStory = () => {
    const nextNum = project.stories.length + 1;
    const newId = `story-${Math.random().toString(36).substring(2, 9)}`;
    const newStory = createNewStory(newId, nextNum);
    setProject(prev => ({
      ...prev,
      stories: [...prev.stories, newStory],
      activeStoryId: newId
    }));
  };

  const handleDeleteStory = (e: React.MouseEvent, storyId: string) => {
    e.stopPropagation();
    if (project.stories.length <= 1) {
      alert("At least one act is required.");
      return;
    }
    if (window.confirm("Delete this Act permanently?")) {
      setProject(prev => {
        const remaining = prev.stories.filter(s => s.id !== storyId);
        return {
          ...prev,
          stories: remaining,
          activeStoryId: prev.activeStoryId === storyId ? remaining[0].id : prev.activeStoryId
        };
      });
    }
  };

  const handleAddCharacter = async (char: Character) => {
    if (project.characters.length >= 50) {
      alert("Maximum of 50 characters reached for this free project.");
      return;
    }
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

  // Handler to update master ratio AND reset all panels to follow it
  const handleMasterRatioChange = (ratio: AspectRatio) => {
    setProject(prev => ({
      ...prev,
      aspectRatio: ratio,
      stories: prev.stories.map(s => ({
        ...s,
        panels: s.panels.map(p => ({
          ...p,
          aspectRatio: undefined // Reset to undefined to inherit new master ratio
        }))
      }))
    }));
  };

  const toggleProMode = async () => {
    const newMode = !project.isProMode;
    if (newMode) {
      // @ts-ignore
      const hasKey = await window.aistudio.hasSelectedApiKey();
      if (!hasKey) {
        // @ts-ignore
        await window.aistudio.openSelectKey();
      }
    }
    setProject(prev => ({ ...prev, isProMode: newMode }));
  };

  const activeIssueCharacters = project.characters.filter(c => activeStory.activeCharacterIds.includes(c.id));

  return (
    <div className="flex h-screen w-full bg-slate-950 text-slate-100 overflow-hidden font-sans">
      {/* Modals */}
      {isAddingChar && <AddCharacterWizard onClose={() => setIsAddingChar(false)} onAdd={handleAddCharacter} projectArtStyle={project.artStyle} existingCharacters={project.characters} isPro={project.isProMode} />}
      {isCastManagerOpen && <CastManagerModal onClose={() => setIsCastManagerOpen(false)} onAddNew={() => { setIsCastManagerOpen(false); setIsAddingChar(true); }} characters={project.characters} activeCharacterIds={activeStory.activeCharacterIds} onToggleCharacter={toggleCharacterInIssue} onRemoveCharacter={removeCharacter} onUpdateCharacter={updateCharacter} isPro={project.isProMode} />}
      {isSaveModalOpen && <SaveProjectModal initialFilename={project.title.replace(/\s+/g, '_')} onConfirm={handleConfirmSave} onCancel={() => setIsSaveModalOpen(false)} />}
      
      {/* Settings Modal */}
      {isSettingsOpen && (
        <UserSettingsModal 
          user={{ email: "jibel.b@gmail.com", id: project.id }} 
          isPro={project.isProMode || false}
          onTogglePro={toggleProMode}
          onLogout={() => {}} 
          onClose={() => setIsSettingsOpen(false)} 
        />
      )}
      
      {/* File Input Hidden */}
      <input type="file" ref={fileInputRef} onChange={handleLoadProjectFile} style={{display: 'none'}} accept=".json" />

      {/* Desktop Sidebar (Left) */}
      <nav className="hidden md:flex w-16 flex-col items-center py-6 bg-slate-900/50 border-r border-white/5 space-y-8 z-50">
        <Logo />
        <div className="flex flex-col space-y-4">
           <button onClick={() => setIsCastManagerOpen(true)} className="p-3 text-slate-400 hover:text-white hover:bg-white/5 rounded-xl transition-all" title="Characters">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
           </button>
           <button onClick={() => setIsSidebarOpen(true)} className="p-3 text-slate-400 hover:text-white hover:bg-white/5 rounded-xl transition-all" title="Settings">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
           </button>
        </div>
      </nav>

      <main className="flex-1 overflow-y-auto relative flex flex-col order-1">
        {/* Modern Sticky Header */}
        <header className="sticky top-0 z-40 bg-slate-950/80 backdrop-blur-xl border-b border-white/5 p-4 md:px-10 flex items-center justify-between">
          <div className="flex items-center gap-4">
             <div className="md:hidden">
                <Logo />
             </div>
             <input 
                className="bg-transparent border-none text-lg font-black text-white uppercase tracking-tight focus:outline-none display-font"
                value={project.title}
                onChange={(e) => setProject(prev => ({ ...prev, title: e.target.value }))}
             />
          </div>
          
          <div className="flex items-center gap-2">
             <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 bg-slate-900 rounded-full border border-white/5">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Studio Active</span>
             </div>

             {/* Mobile: Hamburger */}
             <button onClick={() => setIsSidebarOpen(true)} className="md:hidden text-white p-2 hover:bg-white/5 rounded-xl ml-1">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
             </button>
          </div>
        </header>

        <div className="flex-1 relative">
          <div className="max-w-5xl mx-auto p-4 md:p-12 space-y-12 pb-32">
            <div className="space-y-4 mb-16">
              <div className="space-y-2">
                <input 
                  className="bg-transparent border-none text-2xl md:text-3xl font-bold text-indigo-400 uppercase tracking-[0.2em] focus:outline-none w-full display-font"
                  value={activeStory.title}
                  onChange={(e) => updateActiveStoryTitle(e.target.value)}
                  placeholder="Act Title"
                />
                <div className="h-0.5 w-12 bg-indigo-600"></div>
              </div>
              <textarea 
                className="w-full bg-slate-900/30 border border-white/5 rounded-2xl p-4 text-slate-400 text-sm focus:border-indigo-500/30 outline-none resize-none h-20 transition-all"
                value={activeStory.actPremise || ''}
                onChange={(e) => updateActiveStoryPremise(e.target.value)}
                placeholder="Describe the overall goal or setting for this act (e.g. 'A high-stakes heist in a rainy cyberpunk city'). This helps the AI maintain continuity from the first panel."
              />
            </div>

            <div className="grid grid-cols-1 gap-12">
              {activeStory.panels.map((panel, idx) => (
                <ComicPanelItem 
                  key={panel.id} 
                  panel={panel} 
                  characters={activeIssueCharacters} 
                  aspectRatio={panel.aspectRatio || project.aspectRatio}
                  projectTitle={project.title}
                  artStyle={project.artStyle}
                  isSidebarOpen={isSidebarOpen}
                  isPro={project.isProMode || false}
                  previousNarrations={activeStory.panels.slice(0, idx).map(p => p.narration).filter(Boolean)}
                  actPremise={activeStory.actPremise}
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
                      narration: '', prompt: '', imageUrl: null, characterIds: [], characterOverrides: {}, status: 'idle',
                      aspectRatio: undefined // Inherit from master
                    }]
                  } : s)
                }));
              }}
              className="w-full py-10 border-2 border-dashed border-white/5 rounded-[2rem] text-slate-500 hover:text-indigo-400 hover:border-indigo-500/30 hover:bg-indigo-500/5 transition-all font-bold tracking-[0.2em] uppercase text-xs"
            >
              Initialize Next Panel
            </button>
          </div>
        </div>
      </main>

      {/* Sidebar Backdrop/Overlay for closing */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 transition-opacity"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Modern Workbench Sidebar (Right) */}
      <aside className={`
        fixed inset-y-0 right-0 z-50 w-80 bg-slate-900 border-l border-white/10 flex flex-col transition-transform duration-500 cubic-bezier(0.4, 0, 0.2, 1) shadow-2xl
        ${isSidebarOpen ? 'translate-x-0' : 'translate-x-full'}
      `}>
        {/* Header with Close on RIGHT */}
        <div className="p-6 border-b border-white/5 flex items-center justify-between">
          <h2 className="text-xs font-black text-white uppercase tracking-widest">Workbench Settings</h2>
          <button 
            onClick={closeSidebar}
            className="p-2 text-slate-400 hover:text-white hover:bg-white/5 rounded-full transition-all"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Action Bar: Save / Load */}
        <div className="p-4 grid grid-cols-2 gap-3 border-b border-white/5">
           <button onClick={handleOpenSaveModal} className="flex items-center justify-center gap-2 py-3 bg-indigo-600/10 hover:bg-indigo-600 text-indigo-400 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border border-indigo-500/20">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
             Save
           </button>
           <button onClick={() => fileInputRef.current?.click()} className="flex items-center justify-center gap-2 py-3 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border border-white/5">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
             Load
           </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8 scrollbar-hide">
          <section className="space-y-4 border-b border-white/5 pb-6">
             <div className="flex items-center justify-between">
                <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Story Timeline</h3>
                <button onClick={handleAddStory} className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 transition-colors uppercase">+ New Act</button>
             </div>
             <div className="flex flex-col gap-2">
                {project.stories.map((story, index) => (
                   <div 
                      key={story.id}
                      onClick={() => setProject(prev => ({ ...prev, activeStoryId: story.id }))}
                      className={`
                        relative flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer group
                        ${project.activeStoryId === story.id 
                          ? 'bg-indigo-600/10 border-indigo-500/50 text-white shadow-lg shadow-indigo-500/10' 
                          : 'bg-slate-800/40 border-white/5 text-slate-400 hover:bg-slate-800 hover:border-white/10'}
                      `}
                   >
                      <div className="flex flex-col min-w-0">
                         <span className="text-[9px] font-black uppercase tracking-widest opacity-60">Act {index + 1}</span>
                         <span className="text-xs font-bold truncate pr-2">{story.title}</span>
                      </div>
                      
                      {project.activeStoryId === story.id ? (
                        <div className="w-2 h-2 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.8)] flex-shrink-0"></div>
                      ) : (
                         <button 
                           onClick={(e) => handleDeleteStory(e, story.id)}
                           className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-500/20 text-slate-500 hover:text-red-400 rounded-lg transition-all"
                           title="Delete Act"
                         >
                           <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                         </button>
                      )}
                   </div>
                ))}
             </div>
          </section>

          <section className="space-y-4">
             <div className="flex items-center justify-between">
                <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Project Cast</h3>
                <button onClick={() => setIsCastManagerOpen(true)} className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 transition-colors uppercase">Manage</button>
             </div>
             <div className="flex flex-wrap gap-2">
                {activeIssueCharacters.slice(0, 50).map(char => (
                   <div key={char.id} className="w-10 h-10 rounded-full border border-white/10 overflow-hidden ring-2 ring-transparent hover:ring-indigo-500 transition-all">
                      <img src={char.imageUrl} className="w-full h-full object-cover" title={char.name} />
                   </div>
                ))}
                <button onClick={() => setIsCastManagerOpen(true)} className="w-10 h-10 rounded-full border-2 border-dashed border-white/10 flex items-center justify-center text-slate-500 hover:border-indigo-500 hover:text-indigo-400 transition-all">
                   <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                </button>
             </div>
          </section>

          <section className="space-y-4 pt-6 border-t border-white/5">
             <div className="space-y-2">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Art Direction</label>
                <select 
                  value={project.artStyle} 
                  onChange={(e) => setProject(prev => ({ ...prev, artStyle: e.target.value }))}
                  className="w-full bg-slate-800 text-xs text-white rounded-xl p-3 border border-white/10 outline-none focus:ring-1 focus:ring-indigo-500 transition-all"
                >
                  {ART_STYLE_PRESETS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
             </div>

             <div className="space-y-2">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Master Aspect Ratio</label>
                <div className="grid grid-cols-3 gap-1">
                   {(["1:1", "16:9", "9:16", "4:3", "3:4"] as AspectRatio[]).map(ratio => (
                      <button
                         key={ratio}
                         onClick={() => handleMasterRatioChange(ratio)}
                         className={`py-2 text-[10px] font-bold rounded-lg border transition-all ${project.aspectRatio === ratio ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-800 text-slate-400 border-white/5 hover:border-white/10'}`}
                      >
                         {ratio}
                      </button>
                   ))}
                </div>
                <p className="text-[9px] text-slate-600 mt-1 italic">Sets default for all panels.</p>
             </div>
          </section>

          <section className="space-y-4 pt-6 border-t border-white/5">
             <div className="bg-slate-800/40 rounded-xl p-4 border border-white/5">
                <div className="flex justify-between items-center mb-2">
                   <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Energy Usage</span>
                   <span className="text-[10px] font-black text-indigo-400">{dailyUsage}/100</span>
                </div>
                <div className="h-1.5 w-full bg-slate-700 rounded-full overflow-hidden">
                   <div className="h-full bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)] transition-all duration-1000" style={{ width: `${Math.min(dailyUsage, 100)}%` }}></div>
                </div>
             </div>
          </section>
        </div>

        <div className="p-6 border-t border-white/5 space-y-3 bg-slate-950/30">
           <button onClick={handleResetProject} className="w-full py-3 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white border border-red-500/20 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all">
              Erase Workbench
           </button>
           <p className="text-[9px] text-center text-slate-600 font-bold uppercase tracking-tight">Comic Studio AI v2.5 Preview</p>
        </div>
      </aside>
    </div>
  );
};

export default App;
