
import React, { useState } from 'react';
import { Character } from '../types';

interface CharacterCardProps {
  character: Character;
  onRemove: (id: string) => void;
  onUpdate: (id: string, updates: Partial<Character>) => void;
  isSelected?: boolean;
  onClick?: () => void;
  compact?: boolean;
}

const CharacterCard: React.FC<CharacterCardProps> = ({ 
  character, 
  onRemove, 
  onUpdate, 
  isSelected = false, 
  onClick,
  compact = false
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(character.name);
  const [editDesc, setEditDesc] = useState(character.description);
  const [imgError, setImgError] = useState(false);

  const handleSave = () => {
    onUpdate(character.id, { name: editName, description: editDesc });
    setIsEditing(false);
  };

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = character.imageUrl;
    link.download = `${character.name.replace(/\s+/g, '_')}_design.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        onUpdate(character.id, { imageUrl: reader.result as string });
        setImgError(false);
      };
      reader.readAsDataURL(file);
    }
  };

  if (isEditing) {
    return (
      <div className="bg-slate-900 border border-white/20 rounded-xl p-3 space-y-3 relative z-50 shadow-2xl animate-in fade-in zoom-in-95" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3">
           <div className="relative w-12 h-12 rounded-full overflow-hidden border border-white/20 group flex-shrink-0">
             <img src={character.imageUrl} className="w-full h-full object-cover" />
             <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer">
               <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
               </svg>
               <input type="file" onChange={handleFileUpload} className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" />
             </div>
           </div>
           <input 
            type="text" 
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            className="flex-1 bg-slate-800 border border-white/10 rounded px-2 py-1.5 text-xs text-white focus:outline-none focus:border-yellow-400"
            placeholder="Name"
          />
        </div>
        
        <div>
           <textarea 
             value={editDesc}
             onChange={(e) => setEditDesc(e.target.value)}
             className="w-full bg-slate-800 border border-white/10 rounded px-2 py-2 text-xs text-slate-300 h-20 resize-none focus:outline-none focus:border-yellow-400"
             placeholder="Description..."
           />
        </div>

        <div className="flex gap-2">
          <button onClick={handleSave} className="flex-1 bg-yellow-400 text-black font-bold py-1.5 rounded text-xs hover:bg-yellow-300">SAVE</button>
          <button onClick={() => setIsEditing(false)} className="flex-1 bg-slate-800 text-slate-400 font-bold py-1.5 rounded text-xs hover:bg-slate-700">CANCEL</button>
        </div>
      </div>
    );
  }

  return (
    <div 
      onClick={onClick}
      className={`
        relative group flex items-center gap-3 transition-all rounded-xl
        ${onClick ? 'cursor-pointer hover:bg-white/5' : ''}
        ${isSelected ? 'bg-white/5 ring-1 ring-yellow-400' : ''}
        ${compact ? 'p-2' : 'p-2.5'}
      `}
    >
      <div className={`
        relative rounded-full overflow-hidden border flex-shrink-0 shadow-sm bg-slate-800 transition-all
        ${isSelected ? 'border-yellow-400 scale-105' : 'border-white/10'}
        ${compact ? 'w-8 h-8' : 'w-10 h-10'}
      `}>
        {!imgError ? (
          <img 
            src={character.imageUrl} 
            alt={character.name} 
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-slate-700 text-slate-400">
             <span className="text-[8px] font-bold">ERR</span>
          </div>
        )}
        
        {isSelected && (
          <div className="absolute inset-0 bg-yellow-400/20 backdrop-blur-[1px] flex items-center justify-center">
             <div className="bg-yellow-400 rounded-full p-0.5">
               <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-black" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
             </div>
          </div>
        )}
      </div>
      
      <div className="flex-1 min-w-0">
         <h3 className={`font-bold text-slate-200 truncate group-hover:text-white transition-colors ${compact ? 'text-xs' : 'text-sm'}`}>
            {character.name}
         </h3>
      </div>

      {/* Action Buttons - Reveal on Hover */}
      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button 
          onClick={(e) => {
             e.preventDefault();
             e.stopPropagation();
             handleDownload();
          }}
          className="text-slate-500 hover:text-white p-1 rounded transition-colors"
          title="Download"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
        </button>
        <button 
          onClick={(e) => {
             e.preventDefault();
             e.stopPropagation();
             setIsEditing(true);
          }}
          className="text-slate-500 hover:text-white p-1 rounded transition-colors"
          title="Edit"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor"><path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" /></svg>
        </button>
        <button 
          onClick={(e) => {
             e.preventDefault();
             e.stopPropagation();
             onRemove(character.id);
          }}
          className="text-slate-500 hover:text-red-400 p-1 rounded transition-colors"
          title="Remove"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
        </button>
      </div>
    </div>
  );
};

export default CharacterCard;
