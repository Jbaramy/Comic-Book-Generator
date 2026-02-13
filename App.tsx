
import React, { useState, useEffect, useCallback } from 'react';
import { Character, Panel, ComicProject, AspectRatio } from './types';
import CharacterCard from './components/CharacterCard';
import ComicPanelItem from './components/ComicPanelItem';

const App: React.FC = () => {
  const [project, setProject] = useState<ComicProject>({
    id: 'default',
    title: 'NEW EPIC STORY',
    characters: [],
    panels: Array.from({ length: 3 }, (_, i) => ({
      id: Math.random().toString(36).substr(2, 9),
      pageNumber: i + 1,
      narration: '',
      prompt: '',
      imageUrl: null,
      status: 'idle'
    })),
    aspectRatio: '16:9'
  });

  const [newChar, setNewChar] = useState({ name: '', description: '', image: '' });
  const [isAddingChar, setIsAddingChar] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewChar(prev => ({ ...prev, image: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const addCharacter = () => {
    if (!newChar.name || !newChar.image) return;
    const char: Character = {
      id: Math.random().toString(36).substr(2, 9),
      name: newChar.name,
      description: newChar.description,
      imageUrl: newChar.image
    };
    setProject(prev => ({ ...prev, characters: [...prev.characters, char].slice(0, 10) }));
    setNewChar({ name: '', description: '', image: '' });
    setIsAddingChar(false);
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

  const updatePanel = (panelId: string, updates: Partial<Panel>) => {
    setProject(prev => ({
      ...prev,
      panels: prev.panels.map(p => p.id === panelId ? { ...p, ...updates } : p)
    }));
  };

  const changePageCount = (count: number) => {
    const currentCount = project.panels.length;
    if (count > currentCount) {
      const newPanels = Array.from({ length: count - currentCount }, (_, i) => ({
        id: Math.random().toString(36).substr(2, 9),
        pageNumber: currentCount + i + 1,
        narration: '',
        prompt: '',
        imageUrl: null,
        status: 'idle' as const
      }));
      setProject(prev => ({ ...prev, panels: [...prev.panels, ...newPanels] }));
    } else {
      setProject(prev => ({ ...prev, panels: prev.panels.slice(0, count) }));
    }
  };

  const updateAspectRatio = (ratio: AspectRatio) => {
    setProject(prev => ({ ...prev, aspectRatio: ratio }));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row overflow-hidden">
      {/* Sidebar: Characters & Config */}
      <aside className="w-full md:w-80 bg-slate-900 border-r border-slate-800 p-6 flex-shrink-0 flex flex-col gap-6 overflow-y-auto max-h-screen md:sticky top-0">
        <div className="space-y-2">
          <h1 className="comic-font text-4xl text-yellow-400 leading-none">COMIC AI<br/>FORGE</h1>
          <p className="text-xs text-slate-500 uppercase tracking-widest font-bold">Series Creator Edition</p>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="comic-font text-2xl uppercase">Cast</h2>
            <span className="text-xs bg-slate-800 px-2 py-1 rounded text-slate-400">
              {project.characters.length}/10
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {project.characters.map(char => (
              <CharacterCard 
                key={char.id} 
                character={char} 
                onRemove={removeCharacter}
                onUpdate={updateCharacter}
              />
            ))}
            
            {project.characters.length < 10 && !isAddingChar && (
              <button 
                onClick={() => setIsAddingChar(true)}
                className="border-2 border-dashed border-slate-700 rounded-lg p-4 text-slate-500 hover:border-yellow-400 hover:text-yellow-400 transition-colors flex flex-col items-center justify-center gap-2 group"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 group-hover:scale-110 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                <span className="comic-font text-lg">ADD CHARACTER</span>
              </button>
            )}

            {isAddingChar && (
              <div className="bg-slate-800 p-4 rounded-lg border-2 border-yellow-400 space-y-3">
                <div className="aspect-square bg-slate-700 rounded overflow-hidden relative group cursor-pointer border border-slate-600">
                  {newChar.image ? (
                    <img src={newChar.image} className="w-full h-full object-cover" />
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-slate-500">
                       <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}
                  <input type="file" onChange={handleFileUpload} className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" />
                </div>
                <input 
                  type="text" 
                  placeholder="Character Name" 
                  className="w-full bg-slate-700 rounded px-3 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-yellow-400 font-bold"
                  value={newChar.name}
                  onChange={(e) => setNewChar(prev => ({...prev, name: e.target.value}))}
                />
                <textarea 
                  placeholder="Key traits (e.g. Red suit, messy hair)" 
                  className="w-full bg-slate-700 rounded px-3 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-yellow-400 h-20 resize-none"
                  value={newChar.description}
                  onChange={(e) => setNewChar(prev => ({...prev, description: e.target.value}))}
                />
                <div className="flex gap-2">
                   <button onClick={addCharacter} className="flex-1 bg-yellow-400 text-black comic-font py-1 rounded hover:bg-yellow-300">ADD</button>
                   <button onClick={() => setIsAddingChar(false)} className="flex-1 bg-slate-600 comic-font py-1 rounded hover:bg-slate-500">CANCEL</button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-auto pt-6 border-t border-slate-800 space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="comic-font text-lg uppercase">Aspect Ratio</span>
              <select 
                value={project.aspectRatio}
                onChange={(e) => updateAspectRatio(e.target.value as AspectRatio)}
                className="bg-slate-800 border border-slate-700 rounded px-3 py-1 focus:outline-none text-sm"
              >
                <option value="16:9">Cinematic (16:9)</option>
                <option value="4:3">Classic (4:3)</option>
                <option value="1:1">Square (1:1)</option>
                <option value="9:16">Portrait (9:16)</option>
                <option value="3:4">Manga (3:4)</option>
              </select>
            </div>
            
            <div className="flex items-center justify-between">
              <span className="comic-font text-lg uppercase">Story Length</span>
              <select 
                value={project.panels.length}
                onChange={(e) => changePageCount(Number(e.target.value))}
                className="bg-slate-800 border border-slate-700 rounded px-3 py-1 focus:outline-none text-sm"
              >
                {[1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20].map(n => (
                  <option key={n} value={n}>{n} Panels</option>
                ))}
              </select>
            </div>
          </div>
          <button className="w-full bg-blue-600 hover:bg-blue-500 text-white comic-font text-2xl py-3 rounded-lg shadow-lg transform transition-transform active:scale-95">
            EXPORT SERIES
          </button>
        </div>
      </aside>

      {/* Main Stage: Panels */}
      <main className="flex-1 overflow-y-auto p-4 md:p-12 halftone">
        <div className="max-w-4xl mx-auto space-y-12">
          <div className="bg-white border-4 border-black inline-block px-8 py-2 transform -rotate-1 shadow-[10px_10px_0px_0px_rgba(0,0,0,1)]">
            <input 
              className="comic-font text-5xl text-black bg-transparent border-none focus:outline-none text-center w-full uppercase"
              value={project.title}
              onChange={(e) => setProject(prev => ({ ...prev, title: e.target.value }))}
            />
          </div>

          <div className="space-y-16">
            {project.panels.map(panel => (
              <ComicPanelItem 
                key={panel.id} 
                panel={panel} 
                characters={project.characters}
                aspectRatio={project.aspectRatio}
                onUpdate={updatePanel}
              />
            ))}
          </div>

          <footer className="py-20 text-center opacity-30">
            <p className="comic-font text-2xl italic uppercase text-slate-300">End of Issue #1</p>
          </footer>
        </div>
      </main>
    </div>
  );
};

export default App;
