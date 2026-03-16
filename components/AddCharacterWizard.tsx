
import React, { useState } from 'react';
import { describeCharacterFromImage, generateCharacterDescription, generateCharacterPortrait } from '../services/geminiService';
import { Character } from '../types';

interface AddCharacterWizardProps {
  onClose: () => void;
  onAdd: (char: Character) => void;
  projectArtStyle: string;
  existingCharacters: Character[];
  isPro?: boolean;
}

const SIZE_OPTIONS = [
  "Average Build",
  "Statuesque & Powerful",
  "Petite & Agile",
  "Hulking Behemoth",
  "Lanky & Sinister",
  "Robust & Sturdy",
  "Youthful / Small",
  "Colossal"
];

const AddCharacterWizard: React.FC<AddCharacterWizardProps> = ({ onClose, onAdd, projectArtStyle, existingCharacters, isPro = false }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [size, setSize] = useState(SIZE_OPTIONS[0]);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isGenerated, setIsGenerated] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [selectedStyleRefs, setSelectedStyleRefs] = useState<string[]>([]);

  const toggleStyleRef = (imageUrl: string) => {
    setSelectedStyleRefs(prev => 
      prev.includes(imageUrl) 
        ? prev.filter(img => img !== imageUrl) 
        : [...prev, imageUrl].slice(0, 3) // Max 3 style refs
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const result = reader.result as string;
        setPreviewImage(result);
        setIsGenerated(false);
        setIsLoading(true);
        setLoadingMessage("Decoding visual features...");
        try {
           const desc = await describeCharacterFromImage(result, isPro);
           setDescription(desc);
        } catch(e) { console.error(e); } finally { setIsLoading(false); }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGeneratePreview = async () => {
    if (!name) return alert("Enter a name first.");
    setIsLoading(true);
    setLoadingMessage("Consulting character files...");
    try {
      let finalDesc = description;
      if (!finalDesc) {
        setLoadingMessage("Drafting physical profile...");
        finalDesc = await generateCharacterDescription(name, size, isPro);
        setDescription(finalDesc);
      }
      setLoadingMessage("Rendering portrait...");
      
      // If previewImage is not generated, it's a reference image (person upload)
      const personRef = (!isGenerated && previewImage) ? previewImage : undefined;

      const img = await generateCharacterPortrait(
        finalDesc, 
        projectArtStyle, 
        size, 
        personRef, 
        selectedStyleRefs,
        isPro
      );
      setPreviewImage(img);
      setIsGenerated(true);
    } catch (e) {
      console.error(e);
      alert("Render failed.");
    } finally { setIsLoading(false); }
  };

  const handleConfirmAdd = () => {
    if (!name || !previewImage) return;
    onAdd({
      id: Math.random().toString(36).substr(2, 9),
      name,
      description: description || "No profile data.",
      imageUrl: previewImage,
      size
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-2xl" onClick={onClose}></div>
      
      <div className="relative bg-slate-900 border border-white/10 shadow-[0_50px_100px_rgba(0,0,0,0.8)] w-full max-w-6xl max-h-[95vh] overflow-y-auto rounded-[2.5rem] flex flex-col animate-in fade-in zoom-in-95 duration-500">
        <button onClick={onClose} className="absolute top-8 right-8 text-slate-500 hover:text-white transition-all z-20">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>

        <div className="p-10 md:p-16 space-y-12">
           <header className="space-y-4">
              <h2 className="display-font text-5xl font-black text-white tracking-tight leading-none uppercase">Character Foundry</h2>
              <p className="text-slate-400 text-sm font-medium max-w-lg leading-relaxed uppercase tracking-widest opacity-60">Architecting the visual identity of your studio cast.</p>
           </header>

           {isLoading ? (
             <div className="py-32 flex flex-col items-center justify-center space-y-10">
                <div className="relative w-32 h-32">
                   <div className="absolute inset-0 border-[6px] border-slate-800 rounded-full"></div>
                   <div className="absolute inset-0 border-[6px] border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
                <div className="text-center space-y-2">
                   <p className="text-xl font-black text-white uppercase tracking-[0.4em] animate-pulse">{loadingMessage}</p>
                   <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Awaiting Studio AI Confirmation</p>
                </div>
             </div>
           ) : (
             <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
                <div className="space-y-10">
                   <section className="space-y-4">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">1. Identity & Physique</label>
                        {isGenerated && <span className="text-[9px] font-black text-green-500 uppercase tracking-widest bg-green-500/10 px-2 py-0.5 rounded">Design Finalized</span>}
                      </div>
                      <input 
                        type="text" value={name} onChange={(e) => setName(e.target.value)}
                        className="w-full bg-slate-950 border border-white/5 rounded-3xl px-8 py-6 text-white text-3xl font-black focus:border-indigo-500/50 outline-none placeholder-slate-800 transition-all display-font"
                        placeholder="IDENTIFIER"
                      />
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-4">
                        {SIZE_OPTIONS.map(opt => (
                          <button
                            key={opt} onClick={() => setSize(opt)}
                            className={`px-3 py-3 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all ${size === opt ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-500/20' : 'bg-slate-950 text-slate-500 border-white/5 hover:border-white/10'}`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                   </section>

                   <section className="space-y-4">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">2. Visual Matrix (Identity Reference)</label>
                      <div className={`
                        relative h-64 rounded-[2.5rem] border-2 border-dashed flex items-center justify-center overflow-hidden transition-all
                        ${previewImage ? 'border-indigo-500/30 bg-slate-950 shadow-2xl' : 'border-slate-800 bg-slate-950 hover:border-slate-700'}
                      `}>
                        {previewImage ? (
                          <>
                             <img src={previewImage} className="w-full h-full object-contain p-4" />
                             <button onClick={() => { setPreviewImage(null); setIsGenerated(false); }} className="absolute top-6 right-6 bg-slate-900/80 p-3 rounded-full border border-white/10 text-red-400 hover:scale-110 transition-all">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                             </button>
                             <div className="absolute bottom-6 left-6 bg-indigo-600 text-white text-[9px] font-black px-4 py-1.5 rounded-full uppercase tracking-widest shadow-xl">
                                {isGenerated ? 'AI Final Render' : 'Identity Captured'}
                             </div>
                          </>
                        ) : (
                          <div className="text-center space-y-4 px-10">
                             <div className="w-16 h-16 bg-slate-900 rounded-2xl flex items-center justify-center mx-auto ring-1 ring-white/5">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                             </div>
                             <div>
                                <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Import Person / Reference</p>
                                <p className="text-[9px] text-slate-600 mt-1 uppercase font-bold">Identity capture for face & features</p>
                             </div>
                             <input type="file" onChange={handleFileUpload} className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" />
                          </div>
                        )}
                      </div>
                   </section>

                   {existingCharacters.length > 0 && (
                     <section className="space-y-4 animate-in slide-in-from-left duration-700">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">3. Aesthetic Alignment (Style Sync)</label>
                          <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">{selectedStyleRefs.length}/3 SELECTED</span>
                        </div>
                        <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
                          {existingCharacters.map(char => {
                            const isSelected = selectedStyleRefs.includes(char.imageUrl);
                            return (
                              <button
                                key={char.id}
                                onClick={() => toggleStyleRef(char.imageUrl)}
                                className={`
                                  flex-shrink-0 w-20 h-20 rounded-2xl overflow-hidden border-2 transition-all relative
                                  ${isSelected ? 'border-indigo-500 scale-105 shadow-lg shadow-indigo-500/30' : 'border-white/5 grayscale hover:grayscale-0 hover:border-white/20'}
                                `}
                              >
                                <img src={char.imageUrl} className="w-full h-full object-cover" />
                                {isSelected && (
                                  <div className="absolute inset-0 bg-indigo-600/20 flex items-center justify-center">
                                     <div className="bg-indigo-600 text-white p-1 rounded-full shadow-lg border border-white/20">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                                     </div>
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                        <p className="text-[9px] text-slate-600 font-bold uppercase tracking-widest italic">Reference these cast members to force style consistency.</p>
                     </section>
                   )}
                </div>

                <div className="flex flex-col space-y-10">
                   <section className="flex-1 space-y-4 flex flex-col">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">4. Aesthetic Manifest</label>
                      <textarea 
                        value={description} onChange={(e) => setDescription(e.target.value)}
                        placeholder="Costume specifics, color palette, notable traits..."
                        className="flex-1 w-full bg-slate-950 border border-white/5 rounded-[2rem] px-8 py-8 text-white text-sm outline-none focus:border-indigo-500/50 resize-none leading-relaxed transition-all placeholder-slate-800"
                      />
                   </section>

                   <footer className="pt-10 flex flex-col md:flex-row gap-4">
                      {previewImage && isGenerated ? (
                        <button 
                          onClick={handleConfirmAdd}
                          className="flex-1 bg-white text-black font-black py-6 rounded-3xl text-sm uppercase tracking-widest hover:bg-slate-200 transition-all flex items-center justify-center gap-3 shadow-[0_20px_40px_rgba(255,255,255,0.1)]"
                        >
                          Forge Character
                        </button>
                      ) : (
                        <button 
                          onClick={handleGeneratePreview} disabled={!name}
                          className="flex-1 bg-indigo-600 text-white font-black py-6 rounded-3xl text-sm uppercase tracking-widest hover:bg-indigo-500 transition-all shadow-[0_20px_40px_rgba(79,70,229,0.2)] disabled:opacity-30 flex items-center justify-center gap-3"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" /></svg>
                          Initialize AI Render
                        </button>
                      )}
                      
                      {isGenerated && (
                        <button onClick={handleGeneratePreview} className="px-8 bg-slate-800 text-white font-black rounded-3xl border border-white/5 hover:bg-slate-700 transition-all shadow-xl">
                           <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                        </button>
                      )}
                   </footer>
                </div>
             </div>
           )}
        </div>
      </div>
    </div>
  );
};

export default AddCharacterWizard;
