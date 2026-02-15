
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

  const handleSave = () => {
    onUpdate(character.id, { name: editName, description: editDesc });
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="bg-slate-900/90 backdrop-blur-xl border border-indigo-500/30 rounded-2xl p-4 space-y-4 shadow-2xl animate-in zoom-in-95 w-full" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-3">
           <div className="w-12 h-12 rounded-xl overflow-hidden ring-1 ring-white/10 shadow-inner bg-slate-800">
             <img src={character.imageUrl} className="w-full h-full object-cover" />
           </div>
           <input 
            type="text" 
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            className="flex-1 bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-indigo-500"
            placeholder="Name"
          />
        </div>
        <textarea 
           value={editDesc}
           onChange={(e) => setEditDesc(e.target.value)}
           className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-3 text-xs text-slate-400 h-24 resize-none outline-none focus:border-indigo-500 leading-relaxed"
           placeholder="Appearance details..."
        />
        <div className="flex gap-2">
          <button onClick={handleSave} className="flex-1 bg-indigo-600 text-white font-black py-2.5 rounded-xl text-[10px] uppercase tracking-widest hover:bg-indigo-500 transition-all">Apply</button>
          <button onClick={() => setIsEditing(false)} className="flex-1 bg-slate-800 text-slate-400 font-bold py-2.5 rounded-xl text-[10px] uppercase tracking-widest">Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div 
      onClick={onClick}
      className={`
        relative group flex items-center gap-4 transition-all rounded-2xl p-3 border w-full
        ${onClick ? 'cursor-pointer' : ''}
        ${isSelected ? 'bg-indigo-600/10 border-indigo-500/50 shadow-[0_10px_30px_rgba(79,70,229,0.15)]' : 'bg-slate-900/40 border-white/5 hover:border-white/10 hover:bg-slate-900/60'}
      `}
    >
      <div className={`
        relative rounded-xl overflow-hidden border flex-shrink-0 bg-slate-800 transition-all duration-500
        ${isSelected ? 'border-indigo-400 scale-105 shadow-xl' : 'border-white/10'}
        ${compact ? 'w-10 h-10' : 'w-14 h-14'}
      `}>
        <img 
          src={character.imageUrl} 
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
        />
        {isSelected && (
          <div className="absolute top-1 right-1 bg-indigo-500 rounded-full p-0.5 shadow-lg border border-white/20">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-2 w-2 text-white" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
          </div>
        )}
      </div>
      
      <div className="flex-1 min-w-0">
         <h3 className={`font-black uppercase tracking-tight truncate transition-colors ${isSelected ? 'text-indigo-400' : 'text-slate-200'} ${compact ? 'text-xs' : 'text-sm'}`}>
            {character.name}
         </h3>
         {!compact && character.size && (
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{character.size}</span>
         )}
      </div>

      {!compact && (
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button onClick={e => { e.stopPropagation(); setIsEditing(true); }} className="p-2 text-slate-500 hover:text-white rounded-lg hover:bg-white/5 transition-all">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
          </button>
          <button onClick={e => { e.stopPropagation(); onRemove(character.id); }} className="p-2 text-slate-500 hover:text-red-400 rounded-lg hover:bg-red-500/5 transition-all">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          </button>
        </div>
      )}
    </div>
  );
};

export default CharacterCard;
