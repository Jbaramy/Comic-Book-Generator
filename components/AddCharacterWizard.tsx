
import React, { useState } from 'react';
import { suggestComicStyles, generateCharacterVariant, generateCharacterPortrait, describeCharacterFromImage, generateCharacterDescription } from '../services/geminiService';
import { Character } from '../types';

interface AddCharacterWizardProps {
  onClose: () => void;
  onAdd: (char: Character) => void;
  projectArtStyle: string;
  existingCharacters: Character[];
}

const AddCharacterWizard: React.FC<AddCharacterWizardProps> = ({ onClose, onAdd, projectArtStyle, existingCharacters }) => {
  const [step, setStep] = useState<'input' | 'processing_styles' | 'selection'>('input');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  
  // For Photo Flow
  const [stylePreviews, setStylePreviews] = useState<{style: string, imageUrl: string}[]>([]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setUploadedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Option A: Use Image As Is (Finished Art)
  const handleUseAsIs = async () => {
    if (!name) return alert("Please enter a character name.");
    if (!uploadedImage) return;

    setIsLoading(true);
    setLoadingMessage("Analyzing character details...");
    try {
      let finalDesc = description;
      if (!finalDesc) {
        finalDesc = await describeCharacterFromImage(uploadedImage);
      }
      
      onAdd({
        id: Math.random().toString(36).substr(2, 9),
        name,
        description: finalDesc,
        imageUrl: uploadedImage
      });
      onClose();
    } catch (e) {
      console.error(e);
      alert("Failed to process image.");
    } finally {
      setIsLoading(false);
    }
  };

  // Option B: Transform Photo (Style Transfer)
  const handleAnalyzeAndStyle = async () => {
    if (!name) return alert("Please enter a character name.");
    if (!uploadedImage) return;

    setIsLoading(true);
    setStep('processing_styles');
    
    try {
      setLoadingMessage(existingCharacters.length > 0 ? "Analyzing cast & suggesting matching styles..." : "Analyzing facial features...");
      
      // 1. Get Text Suggestions (aware of existing characters)
      const styles = await suggestComicStyles(uploadedImage, existingCharacters);
      
      setLoadingMessage("Generating style previews...");
      
      setStylePreviews([]);
      const results: {style: string, imageUrl: string}[] = [];
      
      // 2. Generate previews sequentially to avoid API rate limits (quota)
      for (const style of styles) {
        setLoadingMessage(`Forging variant: ${style}...`);
        try {
          const img = await generateCharacterVariant(uploadedImage, style, projectArtStyle);
          if (img) {
            results.push({ style, imageUrl: img });
            // Update state incrementally so user sees progress
            setStylePreviews(prev => [...prev, { style, imageUrl: img }]);
          }
        } catch (e) {
          console.error(`Failed to generate style: ${style}`, e);
        }
      }

      if (results.length === 0) {
        throw new Error("Failed to generate any previews. API limit or content error.");
      }

      setStep('selection');

    } catch (e) {
      console.error(e);
      alert("Failed to generate style previews. Try standard generation or try again later.");
      setStep('input');
    } finally {
      setIsLoading(false);
    }
  };

  // Option C: Text Only Generation
  const handleTextGeneration = async () => {
    if (!name) return alert("Please enter a character name.");
    
    setIsLoading(true);
    setLoadingMessage("Designing character from scratch...");
    try {
      let finalDesc = description;
      if (!finalDesc) {
        finalDesc = await generateCharacterDescription(name);
      }
      // Uses the updated generateCharacterPortrait which enforces headshots
      const img = await generateCharacterPortrait(finalDesc, projectArtStyle);
      
      onAdd({
        id: Math.random().toString(36).substr(2, 9),
        name,
        description: finalDesc,
        imageUrl: img
      });
      onClose();
    } catch (e) {
      console.error(e);
      alert("Generation failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectStyle = async (preview: {style: string, imageUrl: string}) => {
    setIsLoading(true);
    setLoadingMessage("Finalizing character sheet...");
    try {
       // Generate description matching the new look
       const desc = await describeCharacterFromImage(preview.imageUrl);
       
       onAdd({
         id: Math.random().toString(36).substr(2, 9),
         name,
         description: desc,
         imageUrl: preview.imageUrl
       });
       onClose();
    } catch (e) {
      console.error(e);
      // Fallback
      onAdd({
        id: Math.random().toString(36).substr(2, 9),
        name,
        description: `A ${preview.style} character named ${name}`,
        imageUrl: preview.imageUrl
      });
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border-4 border-black shadow-[10px_10px_0px_0px_#facc15] w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-lg p-6 relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-slate-500 hover:text-white">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>

        <h2 className="comic-font text-3xl text-yellow-400 mb-2 uppercase tracking-wider">
          {step === 'input' && "New Character"}
          {step === 'processing_styles' && "Forging Concepts..."}
          {step === 'selection' && "Select Your Hero"}
        </h2>

        {/* LOADING STATE */}
        {isLoading && (
          <div className="flex flex-col items-center justify-center py-20 space-y-6">
            <div className="relative">
               <div className="w-24 h-24 border-8 border-slate-800 rounded-full"></div>
               <div className="absolute inset-0 border-8 border-yellow-400 border-t-transparent rounded-full animate-spin"></div>
            </div>
            <p className="text-xl comic-font text-white animate-pulse tracking-wide">{loadingMessage}</p>
          </div>
        )}

        {/* STEP 1: INPUT */}
        {!isLoading && step === 'input' && (
          <div className="space-y-8">
            <div className="flex gap-8 flex-col md:flex-row">
              {/* Left: Identity */}
              <div className="flex-1 space-y-6">
                <div className="space-y-2">
                  <label className="text-xs uppercase font-bold text-yellow-400 tracking-widest">1. Character Identity</label>
                  <input 
                    type="text" 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-slate-800 border-2 border-slate-700 rounded-lg px-4 py-3 text-white focus:border-yellow-400 outline-none font-bold text-xl placeholder-slate-600"
                    placeholder="e.g. Doctor Chronos"
                  />
                </div>
                
                <div className="space-y-2">
                  <label className="text-xs uppercase font-bold text-yellow-400 tracking-widest">2. Visual Reference</label>
                  <div className={`
                    border-2 border-dashed rounded-xl h-48 flex items-center justify-center relative group transition-all
                    ${uploadedImage ? 'border-yellow-400 bg-slate-800' : 'border-slate-700 bg-slate-800/50 hover:border-slate-500'}
                  `}>
                    {uploadedImage ? (
                      <div className="relative h-full w-full p-2">
                        <img src={uploadedImage} className="h-full w-full object-contain rounded-lg" />
                        <button 
                          onClick={(e) => {
                             e.preventDefault();
                             setUploadedImage(null);
                          }}
                          className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
                        >
                           <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                        </button>
                      </div>
                    ) : (
                      <div className="text-center text-slate-500">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 mx-auto mb-3 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                        <span className="text-sm font-bold uppercase tracking-wide">Upload Image</span>
                      </div>
                    )}
                    <input type="file" onChange={handleFileUpload} className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" />
                  </div>
                </div>
              </div>

              {/* Right: Description or Actions */}
              <div className="flex-1 space-y-6">
                <div className="space-y-2 h-full flex flex-col">
                  <label className="text-xs uppercase font-bold text-yellow-400 tracking-widest">3. Description (Optional)</label>
                  <textarea 
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={uploadedImage ? "Add extra details to the image..." : "Describe appearance, costume, colors..."}
                    className="flex-1 w-full bg-slate-800 border-2 border-slate-700 rounded-lg px-4 py-3 text-white focus:border-yellow-400 outline-none resize-none"
                    style={{ minHeight: '120px' }}
                  />
                </div>
              </div>
            </div>
            
            <div className="pt-6 border-t border-slate-800">
               {uploadedImage ? (
                 <div className="grid grid-cols-2 gap-4">
                    <button 
                      onClick={handleUseAsIs}
                      disabled={!name}
                      className="group relative flex flex-col items-center justify-center p-6 bg-slate-800 border-2 border-slate-600 rounded-xl hover:border-blue-400 hover:bg-slate-750 transition-all disabled:opacity-50"
                    >
                       <span className="text-blue-400 font-bold text-lg mb-1 group-hover:scale-105 transition-transform">USE AS IS</span>
                       <span className="text-slate-500 text-xs text-center">I have a finished character design.<br/>Just add it to the cast.</span>
                    </button>

                    <button 
                      onClick={handleAnalyzeAndStyle}
                      disabled={!name}
                      className="group relative flex flex-col items-center justify-center p-6 bg-slate-800 border-2 border-slate-600 rounded-xl hover:border-yellow-400 hover:bg-slate-750 transition-all disabled:opacity-50"
                    >
                       <span className="text-yellow-400 font-bold text-lg mb-1 group-hover:scale-105 transition-transform">STYLIZE PHOTO</span>
                       <span className="text-slate-500 text-xs text-center">This is a photo of a person.<br/>Create comic designs for me.</span>
                       <span className="absolute top-2 right-2 bg-yellow-400 text-black text-[10px] font-bold px-2 py-0.5 rounded-full">AI</span>
                    </button>
                 </div>
               ) : (
                 <button 
                    onClick={handleTextGeneration}
                    disabled={!name}
                    className="w-full bg-yellow-400 hover:bg-yellow-300 text-black comic-font text-2xl py-4 rounded-xl shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-[1.01] transition-transform"
                 >
                   GENERATE CHARACTER FROM TEXT >
                 </button>
               )}
            </div>
          </div>
        )}

        {/* STEP 3: SELECTION */}
        {!isLoading && step === 'selection' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
               <p className="text-slate-300">We generated these concepts based on your photo. Choose the one that fits your story.</p>
               <button onClick={() => setStep('input')} className="text-slate-500 hover:text-white text-sm underline">Back to Edit</button>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {stylePreviews.map((preview, idx) => (
                <div key={idx} className="space-y-3 group">
                  <div 
                    onClick={() => handleSelectStyle(preview)}
                    className="cursor-pointer relative aspect-square rounded-xl overflow-hidden border-4 border-slate-800 hover:border-yellow-400 hover:shadow-[0_0_20px_rgba(250,204,21,0.3)] transition-all transform hover:-translate-y-1"
                  >
                    <img src={preview.imageUrl} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-center p-4">
                       <span className="bg-yellow-400 text-black font-bold px-4 py-2 rounded-full text-sm">SELECT</span>
                    </div>
                  </div>
                  <div className="text-center">
                    <h3 className="text-white font-bold text-sm uppercase tracking-wider">{preview.style}</h3>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default AddCharacterWizard;
