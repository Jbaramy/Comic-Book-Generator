
import React from 'react';
import { Character } from '../types';
import CharacterCard from './CharacterCard';

interface CastManagerModalProps {
  onClose: () => void;
  onAddNew: () => void;
  characters: Character[];
  activeCharacterIds: string[];
  onToggleCharacter: (id: string) => void;
  onRemoveCharacter: (id: string) => void;
  onUpdateCharacter: (id: string, updates: Partial<Character>) => void;
}

const CastManagerModal: React.FC<CastManagerModalProps> = ({ 
  onClose, 
  onAddNew, 
  characters, 
  activeCharacterIds, 
  onToggleCharacter,
  onRemoveCharacter,
  onUpdateCharacter
}) => {
  return (
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-slate-900 border border-white/10 shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col rounded-2xl overflow-hidden relative">
        
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-white/5 bg-slate-900/50 backdrop-blur">
          <div>
            <h2 className="display-font text-2xl font-black text-white tracking-tight">PROJECT CAST ROSTER</h2>
            <p className="text-slate-400 text-sm mt-1">
              Select characters to appear in the <span className="text-yellow-400 font-bold">Current Issue</span>.
            </p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full text-slate-400 hover:text-white transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Toolbar / Stats */}
        <div className="px-6 py-3 bg-slate-800/30 border-b border-white/5 flex items-center justify-between">
           <div className="flex gap-4">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Total Roster: <span className="text-white">{characters.length}</span>
              </div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                In Issue: <span className="text-yellow-400">{activeCharacterIds.length}</span>
              </div>
           </div>
        </div>

        {/* Grid Content */}
        <div className="flex-1 overflow-y-auto p-6 scrollbar-hide">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            
            {/* Add New Button */}
            <button 
              onClick={onAddNew}
              className="flex flex-col items-center justify-center gap-3 h-full min-h-[140px] border-2 border-dashed border-white/10 hover:border-yellow-400/50 rounded-xl bg-white/5 hover:bg-yellow-400/5 transition-all group"
            >
              <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center group-hover:scale-110 transition-transform">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-slate-400 group-hover:text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 group-hover:text-white">Create New</span>
            </button>

            {/* Character List */}
            {characters.map(char => {
              const isSelected = activeCharacterIds.includes(char.id);
              return (
                <div 
                  key={char.id} 
                  onClick={() => onToggleCharacter(char.id)}
                  className={`
                    relative rounded-xl border-2 transition-all cursor-pointer overflow-hidden
                    ${isSelected ? 'border-yellow-400 bg-yellow-400/5' : 'border-slate-800 bg-slate-800/50 hover:border-slate-600'}
                  `}
                >
                  <div className="p-3">
                    <CharacterCard 
                      character={char} 
                      onRemove={onRemoveCharacter} 
                      onUpdate={onUpdateCharacter}
                      isSelected={isSelected}
                    />
                  </div>
                  
                  {/* Selection Status Bar */}
                  <div className={`
                    h-8 flex items-center justify-center text-[10px] font-bold uppercase tracking-wider transition-colors
                    ${isSelected ? 'bg-yellow-400 text-black' : 'bg-slate-800 text-slate-500'}
                  `}>
                    {isSelected ? 'Selected for Issue' : 'Click to Select'}
                  </div>
                </div>
              );
            })}

          </div>
          
          {characters.length === 0 && (
             <div className="flex flex-col items-center justify-center h-64 text-slate-500">
                <p>No characters created yet.</p>
             </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-white/5 bg-slate-900/50 backdrop-blur flex justify-end">
           <button 
             onClick={onClose}
             className="bg-white text-black font-bold py-3 px-8 rounded-xl hover:bg-slate-200 transition-colors shadow-lg"
           >
             DONE
           </button>
        </div>

      </div>
    </div>
  );
};

export default CastManagerModal;
