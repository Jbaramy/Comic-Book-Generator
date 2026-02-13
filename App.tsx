
import React, { useState, useEffect } from 'react';
import { Character, Panel, ComicProject, AspectRatio, ReferenceType } from './types';
import CharacterCard from './components/CharacterCard';
import ComicPanelItem from './components/ComicPanelItem';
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

// Utility to compress images before saving to local storage
const compressImage = (base64: string): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const MAX_SIZE = 400; // Resize to max 400px for storage efficiency
      let width = img.width;
      let height = img.height;
      
      if (width > height) {
        if (width > MAX_SIZE) {
          height *= MAX_SIZE / width;
          width = MAX_SIZE;
        }
      } else {
        if (height > MAX_SIZE) {
          width *= MAX_SIZE / height;
          height = MAX_SIZE;
        }
      }
      
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
        // Compress to JPEG with 0.7 quality
        resolve(canvas.toDataURL('image/jpeg', 0.7)); 
      } else {
        resolve(base64);
      }
    };
    img.onerror = () => resolve(base64);
  });
};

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
    aspectRatio: '16:9',
    referenceType: 'realistic',
    artStyle: 'American Comic Book (Modern)'
  });

  const [newChar, setNewChar] = useState({ name: '', description: '', image: '' });
  const [isAddingChar, setIsAddingChar] = useState(false);
  const [isDetectingStyle, setIsDetectingStyle] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
  // Character Library State
  const [characterLibrary, setCharacterLibrary] = useState<Character[]>([]);
  const [showLibrary, setShowLibrary] = useState(false);

  // Load library from local storage on mount
  useEffect(() => {
    const savedLib = localStorage.getItem('comic_ai_library');
    if (savedLib) {
      try {
        setCharacterLibrary(JSON.parse(savedLib));
      } catch (e) {
        console.error("Failed to parse character library", e);
      }
    }
  }, []);

  const saveToLibrary = async (character: Character) => {
    // Check if character with same name exists
    const existingIndex = characterLibrary.findIndex(
      c => c.name.toLowerCase() === character.name.toLowerCase()
    );
    
    if (existingIndex >= 0) {
      if (!window.confirm(`Character "${character.name}" already exists in your library. Do you want to overwrite it?`)) {
        return;
      }
    }

    // Compress image to save space
    let optimizedImage = character.imageUrl;
    try {
      optimizedImage = await compressImage(character.imageUrl);
    } catch (e) {
      console.warn("Failed to compress image, saving original.");
    }

    const charToSave = { ...character, imageUrl: optimizedImage };
    const newLib = [...characterLibrary];

    if (existingIndex >= 0) {
      // Preserve the ID from the library version to avoid duplicates if referenced elsewhere
      newLib[existingIndex] = { ...charToSave, id: newLib[existingIndex].id };
    } else {
      newLib.push(charToSave);
    }
    
    try {
      localStorage.setItem('comic_ai_library', JSON.stringify(newLib));
      setCharacterLibrary(newLib);
    } catch (e) {
      alert("Storage Quota Exceeded! Please delete some characters from your library to save new ones.");
    }
  };

  const deleteFromLibrary = (id: string) => {
    if (window.confirm("Are you sure you want to delete this character from your library?")) {
      const newLib = characterLibrary.filter(c => c.id !== id);
      setCharacterLibrary(newLib);
      localStorage.setItem('comic_ai_library', JSON.stringify(newLib));
    }
  };

  const importFromLibrary = (character: Character) => {
    if (project.characters.length >= 5) {
      alert("You can only have up to 5 characters per project.");
      return;
    }
    // Add to current project with a fresh ID to avoid collisions
    const charToAdd = { ...character, id: Math.random().toString(36).substr(2, 9) };
    const newCharacters = [...project.characters, charToAdd];
    setProject(prev => ({ ...prev, characters: newCharacters }));
    
    // Auto detect style if needed
    if (project.referenceType === 'comic' && project.characters.length === 0) {
      performStyleDetection([charToAdd]);
    }
    
    // Switch back to cast view
    setShowLibrary(false);
  };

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

  const addCharacter = async () => {
    if (!newChar.name || !newChar.image) return;
    const char: Character = {
      id: Math.random().toString(36).substr(2, 9),
      name: newChar.name,
      description: newChar.description,
      imageUrl: newChar.image
    };
    
    const newCharacters = [...project.characters, char].slice(0, 5);
    
    setProject(prev => ({ ...prev, characters: newCharacters }));
    setNewChar({ name: '', description: '', image: '' });
    setIsAddingChar(false);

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

  return (
    <div className="flex h-screen w-full bg-slate-950 text-slate-100 overflow-hidden">
      
      {/* Mobile Backdrop */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Responsive Sidebar */}
      <aside className={`
        fixed md:static inset-y-0 left-0 z-50 w-80 bg-slate-900 border-r border-slate-800 p-6 flex-shrink-0 flex flex-col gap-6 overflow-y-auto transition-transform duration-300 ease-in-out shadow-2xl md:shadow-none
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <h1 className="comic-font text-4xl text-yellow-400 leading-none">COMIC AI<br/>FORGE</h1>
            <p className="text-xs text-slate-500 uppercase tracking-widest font-bold">Series Creator Edition</p>
          </div>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="md:hidden text-slate-400 hover:text-white p-1"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Character Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="comic-font text-2xl uppercase">Cast</h2>
            <div className="flex gap-2">
              <button 
                onClick={() => setShowLibrary(!showLibrary)}
                className={`text-[10px] md:text-xs px-2 py-1 rounded font-bold transition-colors ${showLibrary ? 'bg-yellow-400 text-black' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
                title="Toggle Library"
              >
                LIBRARY ({characterLibrary.length})
              </button>
              <span className="text-[10px] md:text-xs bg-slate-800 px-2 py-1 rounded text-slate-400">
                {project.characters.length}/5
              </span>
            </div>
          </div>

          {/* Library View */}
          {showLibrary && (
             <div className="bg-slate-800 rounded-lg p-3 space-y-3 border-2 border-yellow-400/50">
               <div className="flex items-center justify-between">
                 <h3 className="text-xs font-bold uppercase text-yellow-400">Saved Characters</h3>
                 <span className="text-[10px] text-slate-500">Local Storage</span>
               </div>
               {characterLibrary.length === 0 ? (
                 <p className="text-xs text-slate-500 italic py-4 text-center">No characters saved yet. <br/>Save characters from your Cast list.</p>
               ) : (
                 <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                   {characterLibrary.map(char => (
                     <div key={char.id} className="flex items-center gap-2 bg-slate-700 p-2 rounded hover:bg-slate-600 transition-colors group">
                       <img src={char.imageUrl} className="w-10 h-10 rounded object-cover flex-shrink-0 bg-slate-900" />
                       <div className="flex-1 min-w-0">
                         <p className="text-sm font-bold truncate text-white">{char.name}</p>
                         <p className="text-[10px] truncate text-slate-400">{char.description}</p>
                       </div>
                       <button 
                         onClick={() => importFromLibrary(char)}
                         className="text-green-400 hover:text-green-300 p-1.5 hover:bg-slate-500 rounded transition-colors"
                         title="Add to Project"
                       >
                         <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                         </svg>
                       </button>
                       <button 
                         onClick={() => deleteFromLibrary(char.id)}
                         className="text-red-400 hover:text-red-300 p-1.5 hover:bg-slate-500 rounded transition-colors"
                         title="Delete from Library"
                       >
                         <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                         </svg>
                       </button>
                     </div>
                   ))}
                 </div>
               )}
             </div>
          )}

          {/* Current Project Characters */}
          {!showLibrary && (
            <div className="grid grid-cols-1 gap-4">
              {project.characters.map(char => (
                <CharacterCard 
                  key={char.id} 
                  character={char} 
                  onRemove={removeCharacter}
                  onUpdate={updateCharacter}
                  onSave={saveToLibrary}
                />
              ))}
              
              {project.characters.length < 5 && !isAddingChar && (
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
          )}
        </div>

        {/* Configuration Section */}
        <div className="space-y-6 pt-4 border-t border-slate-800">
           {/* Reference Type Toggle */}
           <div className="space-y-2">
             <label className="comic-font text-lg uppercase text-slate-300">Character References</label>
             <div className="flex bg-slate-800 rounded p-1 border border-slate-700">
               <button 
                onClick={() => updateReferenceType('realistic')}
                className={`flex-1 py-1 text-xs font-bold rounded transition-colors ${project.referenceType === 'realistic' ? 'bg-yellow-400 text-black' : 'text-slate-400 hover:text-white'}`}
               >
                 PHOTOS / REAL
               </button>
               <button 
                onClick={() => updateReferenceType('comic')}
                className={`flex-1 py-1 text-xs font-bold rounded transition-colors ${project.referenceType === 'comic' ? 'bg-yellow-400 text-black' : 'text-slate-400 hover:text-white'}`}
               >
                 COMIC ART
               </button>
             </div>
           </div>

           {/* Art Style Selection */}
           <div className="space-y-2">
             <label className="comic-font text-lg uppercase text-slate-300">Art Style</label>
             {project.referenceType === 'realistic' ? (
                <div className="space-y-1">
                  <select 
                    value={project.artStyle}
                    onChange={(e) => setProject(prev => ({ ...prev, artStyle: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 focus:outline-none text-sm focus:border-yellow-400"
                  >
                    {ART_STYLE_PRESETS.map(style => (
                      <option key={style} value={style}>{style}</option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-500">Select the output style for realistic references.</p>
                </div>
             ) : (
                <div className="space-y-2">
                  <textarea 
                    value={project.artStyle}
                    onChange={(e) => setProject(prev => ({ ...prev, artStyle: e.target.value }))}
                    placeholder="Art style will be auto-detected..."
                    className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 focus:outline-none text-sm focus:border-yellow-400 h-20 resize-none"
                  />
                  <button 
                    onClick={() => performStyleDetection(project.characters)}
                    disabled={isDetectingStyle || project.characters.length === 0}
                    title={project.characters.length === 0 ? "Add characters first" : "Detect style from characters"}
                    className="w-full bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 disabled:text-slate-500 text-white text-xs font-bold py-2 rounded flex items-center justify-center gap-2"
                  >
                    {isDetectingStyle ? (
                       <>
                         <div className="animate-spin h-3 w-3 border-2 border-white border-t-transparent rounded-full"></div>
                         DETECTING...
                       </>
                    ) : (
                       <>
                         <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                         </svg>
                         RE-DETECT STYLE
                       </>
                    )}
                  </button>
                  {project.characters.length === 0 && (
                    <p className="text-[10px] text-yellow-500/80 text-center font-bold">⚠️ Add characters to enable auto-detection</p>
                  )}
                </div>
             )}
           </div>

           {/* Aspect Ratio */}
           <div className="space-y-2">
              <label className="comic-font text-lg uppercase text-slate-300">Aspect Ratio</label>
              <select 
                value={project.aspectRatio}
                onChange={(e) => updateAspectRatio(e.target.value as AspectRatio)}
                className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 focus:outline-none text-sm"
              >
                <option value="16:9">Cinematic (16:9)</option>
                <option value="4:3">Classic (4:3)</option>
                <option value="1:1">Square (1:1)</option>
                <option value="9:16">Portrait (9:16)</option>
                <option value="3:4">Manga (3:4)</option>
              </select>
           </div>
           
           {/* Story Length */}
           <div className="space-y-2">
              <label className="comic-font text-lg uppercase text-slate-300">Story Length</label>
              <select 
                value={project.panels.length}
                onChange={(e) => changePageCount(Number(e.target.value))}
                className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 focus:outline-none text-sm"
              >
                {[1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20].map(n => (
                  <option key={n} value={n}>{n} Panels</option>
                ))}
              </select>
           </div>

           <button className="w-full bg-blue-600 hover:bg-blue-500 text-white comic-font text-2xl py-3 rounded-lg shadow-lg transform transition-transform active:scale-95 mt-4">
             EXPORT SERIES
           </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile Header */}
        <header className="md:hidden bg-slate-900 border-b border-slate-800 p-4 flex items-center justify-between flex-shrink-0 z-40">
           <div className="space-y-1">
             <h1 className="comic-font text-xl text-yellow-400 leading-none">COMIC AI FORGE</h1>
             <p className="text-[10px] text-slate-500 font-bold uppercase">Mobile Edition</p>
           </div>
           <button 
             onClick={() => setIsSidebarOpen(true)}
             className="text-yellow-400 p-2 hover:bg-slate-800 rounded transition-colors"
           >
             <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
             </svg>
           </button>
        </header>

        {/* Scrollable Stage */}
        <main className="flex-1 overflow-y-auto p-4 md:p-12 halftone relative w-full">
          <div className="max-w-4xl mx-auto space-y-12 pb-20">
            <div className="bg-white border-4 border-black inline-block px-4 md:px-8 py-2 transform -rotate-1 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] md:shadow-[10px_10px_0px_0px_rgba(0,0,0,1)] max-w-full">
              <input 
                className="comic-font text-3xl md:text-5xl text-black bg-transparent border-none focus:outline-none text-center w-full uppercase"
                value={project.title}
                onChange={(e) => setProject(prev => ({ ...prev, title: e.target.value }))}
              />
            </div>

            <div className="space-y-12 md:space-y-16">
              {project.panels.map(panel => (
                <ComicPanelItem 
                  key={panel.id} 
                  panel={panel} 
                  characters={project.characters}
                  aspectRatio={project.aspectRatio}
                  projectTitle={project.title}
                  artStyle={project.artStyle}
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
    </div>
  );
};

export default App;
