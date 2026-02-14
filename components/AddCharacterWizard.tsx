
import React, { useState } from 'react';
import { describeCharacterFromImage, generateCharacterDescription, generateCharacterPortrait } from '../services/geminiService';
import { Character } from '../types';

interface AddCharacterWizardProps {
  onClose: () => void;
  onAdd: (char: Character) => void;
  projectArtStyle: string;
  existingCharacters: Character[];
}

const AddCharacterWizard: React.FC<AddCharacterWizardProps> = ({ onClose, onAdd, projectArtStyle, existingCharacters }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isGenerated, setIsGenerated] = useState(false);
  
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const result = reader.result as string;
        setPreviewImage(result);
        setIsGenerated(false);
        
        // Auto-analyze description if currently empty
        if (!description) {
          setIsLoading(true);
          setLoadingMessage("Analyzing character design...");
          try {
             const desc = await describeCharacterFromImage(result);
             setDescription(desc);
          } catch(e) {
             console.error("Analysis failed", e);
          } finally {
             setIsLoading(false);
          }
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGeneratePreview = async () => {
    if (!name) return alert("Please enter a character name.");
    
    setIsLoading(true);
    setLoadingMessage("Designing character...");
    try {
      let finalDesc = description;
      if (!finalDesc) {
        setLoadingMessage("Writing character profile...");
        finalDesc = await generateCharacterDescription(name);
        setDescription(finalDesc);
      }
      
      setLoadingMessage("Generating portrait...");
      const img = await generateCharacterPortrait(finalDesc, projectArtStyle);
      
      setPreviewImage(img);
      setIsGenerated(true);
    } catch (e) {
      console.error(e);
      alert("Generation failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmAdd = () => {
    if (!name) return alert("Please enter a name.");
    if (!previewImage) return alert("Please create or upload a visual design.");

    onAdd({
      id: Math.random().toString(36).substr(2, 9),
      name,
      description: description || "No description provided.",
      imageUrl: previewImage
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-xl flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-white/10 shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl p-8 relative animate-in fade-in zoom-in-95">
        <button onClick={onClose} className="absolute top-6 right-6 text-slate-500 hover:text-white transition-colors">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>

        <h2 className="display-font text-3xl font-black text-white mb-2 tracking-tight">Add New Character</h2>
        <p className="text-slate-400 mb-8">Upload an existing comic design or generate one from scratch.</p>

        {/* LOADING STATE */}
        {isLoading && (
          <div className="flex flex-col items-center justify-center py-24 space-y-8">
            <div className="relative w-24 h-24">
               <div className="absolute inset-0 border-4 border-slate-800 rounded-full"></div>
               <div className="absolute inset-0 border-4 border-yellow-400 border-t-transparent rounded-full animate-spin"></div>
            </div>
            <p className="text-xl font-bold text-white animate-pulse tracking-wide text-center">{loadingMessage}</p>
          </div>
        )}

        {/* INPUT FORM */}
        {!isLoading && (
          <div className="space-y-10">
            <div className="flex gap-10 flex-col md:flex-row">
              {/* Left: Identity */}
              <div className="flex-1 space-y-6">
                <div className="space-y-3">
                  <label className="text-xs uppercase font-bold text-slate-400 tracking-widest">1. Character Identity</label>
                  <input 
                    type="text" 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-5 py-4 text-white focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400 outline-none font-bold text-xl placeholder-slate-700 transition-all"
                    placeholder="e.g. Captain Solar"
                    autoFocus
                  />
                </div>
                
                <div className="space-y-3">
                  <label className="text-xs uppercase font-bold text-slate-400 tracking-widest">2. Visual Design</label>
                  <div className={`
                    border-2 border-dashed rounded-xl h-64 flex items-center justify-center relative group transition-all overflow-hidden
                    ${previewImage ? 'border-yellow-400/50 bg-slate-950' : 'border-slate-700 bg-slate-950 hover:border-slate-500 hover:bg-slate-900'}
                  `}>
                    {previewImage ? (
                      <div className="relative h-full w-full p-2">
                        <img src={previewImage} className="h-full w-full object-contain rounded-lg shadow-lg" />
                        
                        {/* Overlay Controls */}
                        <div className="absolute top-4 right-4 flex gap-2">
                            {/* Clear Button */}
                            <button 
                              onClick={(e) => {
                                 e.preventDefault();
                                 setPreviewImage(null);
                                 setIsGenerated(false);
                              }}
                              className="bg-black/60 hover:bg-red-500 text-white rounded-full p-2 backdrop-blur transition-colors shadow-lg border border-white/10"
                              title="Clear Image"
                            >
                               <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                            </button>
                        </div>
                        
                        {!isGenerated && <div className="absolute bottom-4 left-4 bg-black/60 text-white text-xs px-3 py-1 rounded-full backdrop-blur border border-white/10">Uploaded Design</div>}
                        {isGenerated && <div className="absolute bottom-4 left-4 bg-indigo-600/80 text-white text-xs px-3 py-1 rounded-full backdrop-blur border border-white/10">AI Generated</div>}
                      </div>
                    ) : (
                      <div className="text-center text-slate-500">
                        <div className="w-16 h-16 bg-slate-900 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                             <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                        </div>
                        <span className="text-sm font-bold uppercase tracking-wide">Upload Comic Design</span>
                        <p className="text-xs text-slate-600 mt-1">or use AI Generation below</p>
                      </div>
                    )}
                    
                    {/* File Input is always there to allow drag/drop or click to replace if empty */}
                    {!previewImage && (
                        <input type="file" onChange={handleFileUpload} className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" />
                    )}
                  </div>
                </div>
              </div>

              {/* Right: Description or Actions */}
              <div className="flex-1 space-y-6">
                <div className="space-y-3 h-full flex flex-col">
                  <label className="text-xs uppercase font-bold text-slate-400 tracking-widest">3. Description</label>
                  <textarea 
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={previewImage ? "Refine details about this design..." : "Describe appearance, costume, colors for generation..."}
                    className="flex-1 w-full bg-slate-950 border border-slate-700 rounded-xl px-5 py-4 text-white focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400 outline-none resize-none placeholder-slate-700 transition-all text-sm leading-relaxed"
                    style={{ minHeight: '120px' }}
                  />
                </div>
              </div>
            </div>
            
            <div className="pt-8 border-t border-white/5 flex gap-4">
               {previewImage ? (
                 <>
                    <button 
                        onClick={handleConfirmAdd}
                        className="flex-1 bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-300 hover:to-orange-400 text-black font-black text-lg py-5 rounded-2xl shadow-xl shadow-orange-500/20 transform hover:scale-[1.01] transition-all flex items-center justify-center gap-3"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                        ADD CHARACTER
                    </button>
                    {isGenerated && (
                        <button 
                            onClick={handleGeneratePreview}
                            className="px-6 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-2xl border border-white/10 transition-colors flex items-center gap-2"
                            title="Regenerate with same description"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                        </button>
                    )}
                 </>
               ) : (
                 <button 
                    onClick={handleGeneratePreview}
                    disabled={!name}
                    className="w-full bg-white text-black font-black text-lg py-5 rounded-2xl shadow-xl hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-[1.01] transition-all flex items-center justify-center gap-3"
                 >
                   <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                   GENERATE PORTRAIT
                 </button>
               )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AddCharacterWizard;
