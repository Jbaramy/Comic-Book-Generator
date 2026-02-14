
import React, { useState } from 'react';
import { Character } from '../types';

interface CharacterCardProps {
  character: Character;
  onRemove: (id: string) => void;
  onUpdate: (id: string, updates: Partial<Character>) => void;
}

const CharacterCard: React.FC<CharacterCardProps> = ({ character, onRemove, onUpdate }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(character.name);
  const [editDesc, setEditDesc] = useState(character.description);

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
      };
      reader.readAsDataURL(file);
    }
  };

  if (isEditing) {
    return (
      <div className="bg-slate-800 border-2 border-yellow-400 rounded-lg p-3 space-y-3 relative z-50">
        <div className="flex items-center gap-3">
           <div className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-slate-500 group flex-shrink-0">
             <img src={character.imageUrl} className="w-full h-full object-cover" />
             <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer">
               <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
               </svg>
               <input type="file" onChange={handleFileUpload} className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" />
             </div>
           </div>
           <input 
            type="text" 
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            className="flex-1 bg-slate-700 rounded px-2 py-1 text-sm comic-font"
            placeholder="Name"
          />
        </div>
        
        <div>
           <label className="text-[10px] text-slate-500 uppercase font-bold">Costume / Traits</label>
           <textarea 
             value={editDesc}
             onChange={(e) => setEditDesc(e.target.value)}
             className="w-full bg-slate-700 rounded px-2 py-1 text-xs h-20 resize-none"
             placeholder="Description..."
           />
        </div>

        <div className="flex gap-2">
          <button onClick={handleSave} className="flex-1 bg-yellow-400 text-black comic-font py-1 rounded text-xs">SAVE</button>
          <button onClick={() => setIsEditing(false)} className="flex-1 bg-slate-600 comic-font py-1 rounded text-xs">CANCEL</button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative group bg-slate-800 border-2 border-slate-700 rounded-lg p-2 transition-all hover:border-yellow-400 hover:shadow-lg hover:bg-slate-750">
      
      {/* Compact View: Image + Name only */}
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-yellow-400 flex-shrink-0 shadow-md bg-slate-900">
          <img 
            src={character.imageUrl} 
            alt={character.name} 
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex-1 min-w-0">
           <h3 className="comic-font text-lg text-yellow-400 uppercase truncate leading-tight tracking-wide">{character.name}</h3>
        </div>
      </div>

      {/* Action Buttons - Always visible, High Z-Index, Increased hit area */}
      <div className="absolute top-1/2 -translate-y-1/2 right-2 flex gap-1 z-50 opacity-0 group-hover:opacity-100 transition-opacity">
        <button 
          onClick={(e) => {
             e.preventDefault();
             e.stopPropagation();
             handleDownload();
          }}
          className="bg-purple-600 text-white p-1.5 rounded-full hover:bg-purple-500 shadow-md transform hover:scale-110 transition-transform cursor-pointer"
          title="Export Character Design"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
        <button 
          onClick={(e) => {
             e.preventDefault();
             e.stopPropagation();
             setIsEditing(true);
          }}
          className="bg-blue-600 text-white p-1.5 rounded-full hover:bg-blue-500 shadow-md transform hover:scale-110 transition-transform cursor-pointer"
          title="Edit Character"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
            <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
          </svg>
        </button>
        <button 
          onClick={(e) => {
             e.preventDefault();
             e.stopPropagation();
             onRemove(character.id);
          }}
          className="bg-red-600 text-white p-1.5 rounded-full hover:bg-red-500 shadow-md transform hover:scale-110 transition-transform cursor-pointer"
          title="Remove Character"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default CharacterCard;
