
import React, { useState } from 'react';
import { Character } from '../types';

interface CharacterCardProps {
  character: Character;
  onRemove: (id: string) => void;
  onUpdate: (id: string, updates: Partial<Character>) => void;
  onSave?: (character: Character) => void;
}

const CharacterCard: React.FC<CharacterCardProps> = ({ character, onRemove, onUpdate, onSave }) => {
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
      <div className="bg-slate-800 border-2 border-yellow-400 rounded-lg p-3 space-y-3">
        <div className="relative aspect-square bg-slate-700 rounded overflow-hidden group">
          <img src={character.imageUrl} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer">
            <span className="text-xs comic-font">CHANGE IMAGE</span>
            <input type="file" onChange={handleFileUpload} className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" />
          </div>
        </div>
        <input 
          type="text" 
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          className="w-full bg-slate-700 rounded px-2 py-1 text-sm comic-font"
        />
        <textarea 
          value={editDesc}
          onChange={(e) => setEditDesc(e.target.value)}
          className="w-full bg-slate-700 rounded px-2 py-1 text-xs h-16 resize-none"
        />
        <div className="flex gap-2">
          <button onClick={handleSave} className="flex-1 bg-yellow-400 text-black comic-font py-1 rounded text-xs">SAVE</button>
          <button onClick={() => setIsEditing(false)} className="flex-1 bg-slate-600 comic-font py-1 rounded text-xs">CANCEL</button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative group bg-slate-800 border-2 border-slate-700 rounded-lg overflow-hidden transition-all hover:border-yellow-400">
      <img 
        src={character.imageUrl} 
        alt={character.name} 
        className="w-full h-40 object-cover grayscale group-hover:grayscale-0 transition-all"
      />
      <div className="p-3">
        <h3 className="comic-font text-lg text-yellow-400 uppercase truncate">{character.name}</h3>
        <p className="text-xs text-slate-400 line-clamp-2">{character.description}</p>
      </div>
      <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button 
          onClick={handleDownload}
          className="bg-purple-600 text-white p-1 rounded-full hover:bg-purple-500"
          title="Export Character Design"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
        {onSave && (
          <button 
            onClick={() => onSave(character)}
            className="bg-green-600 text-white p-1 rounded-full hover:bg-green-500"
            title="Save to Library"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path d="M7.707 10.293a1 1 0 10-1.414 1.414l3 3a1 1 0 001.414 0l3-3a1 1 0 00-1.414-1.414L11 11.586V6h5a2 2 0 012 2v7a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2h5v5.586l-1.293-1.293zM9 4a1 1 0 012 0v2H9V4z" />
            </svg>
          </button>
        )}
        <button 
          onClick={() => setIsEditing(true)}
          className="bg-blue-600 text-white p-1 rounded-full hover:bg-blue-500"
          title="Edit Character"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
          </svg>
        </button>
        <button 
          onClick={() => onRemove(character.id)}
          className="bg-red-600 text-white p-1 rounded-full hover:bg-red-500"
          title="Remove Character"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default CharacterCard;
