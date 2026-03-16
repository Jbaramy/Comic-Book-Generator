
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
  isPro?: boolean;
}

const CastManagerModal: React.FC<CastManagerModalProps> = ({ 
  onClose, 
  onAddNew, 
  characters, 
  activeCharacterIds, 
  onToggleCharacter,
  onRemoveCharacter,
  onUpdateCharacter,
  isPro = false
}) => {
  return (
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-slate-900 border border-white/10 shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col rounded-3xl overflow-hidden relative">
        
        {/* Header */}
        <div className="flex items-center justify-between p-8 border-b border-white/5 bg-slate-900/50 backdrop-blur">
          <div>
            <h2 className="display-font text-3xl font-black text-white tracking-tight uppercase">Project Cast Roster</h2>
            <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-2">
              Select characters for the <span className="text-indigo-400">Active Production</span>.
            </p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full text-slate-500 hover:text-white transition-all">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Toolbar / Stats */}
        <div className="px-8 py-4 bg-indigo-600/5 border-b border-white/5 flex items-center justify-between">
           <div className="flex gap-8">
              <div className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">
                Total Roster: <span className="text-white ml-1">{characters.length}/50</span>
              </div>
              <div className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">
                Active In Act: <span className="text-indigo-400 ml-1">{activeCharacterIds.length}</span>
              </div>
           </div>
        </div>

        {/* Grid Content */}
        <div className="flex-1 overflow-y-auto p-8 scrollbar-hide">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            
            {/* Add New Button */}
            {characters.length < 50 && (
              <button 
                onClick={onAddNew}
                className="flex flex-col items-center justify-center gap-4 h-full min-h-[200px] border-2 border-dashed border-white/5 hover:border-indigo-500/40 rounded-[2rem] bg-white/5 hover:bg-indigo-600/5 transition-all group"
              >
                <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center group-hover:scale-110 transition-transform ring-1 ring-white/5 shadow-xl">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-slate-500 group-hover:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <div className="text-center">
                  <span className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 group-hover:text-indigo-400">Initialize Design</span>
                  <p className="text-[9px] text-slate-600 font-bold uppercase mt-1">Available slots remaining</p>
                </div>
              </button>
            )}

            {/* Character List */}
            {characters.map(char => {
              const isSelected = activeCharacterIds.includes(char.id);
              return (
                <div 
                  key={char.id} 
                  onClick={() => onToggleCharacter(char.id)}
                  className={`
                    relative rounded-[2rem] border-2 transition-all cursor-pointer overflow-hidden group/card flex flex-col h-full min-h-[200px]
                    ${isSelected ? 'border-indigo-500 bg-indigo-500/5 shadow-2xl' : 'border-white/5 bg-slate-950/40 hover:border-white/10'}
                  `}
                >
                  <div className="p-4 flex-1 flex items-center w-full">
                    <CharacterCard 
                      character={char} 
                      onRemove={onRemoveCharacter} 
                      onUpdate={onUpdateCharacter}
                      isSelected={isSelected}
                    />
                  </div>
                  
                  {/* Selection Status Bar */}
                  <div className={`
                    h-10 flex items-center justify-center text-[9px] font-black uppercase tracking-[0.2em] transition-all
                    ${isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-600 group-hover/card:text-slate-400'}
                  `}>
                    {isSelected ? 'Active Profile' : 'Select for Scene'}
                  </div>
                </div>
              );
            })}

          </div>
          
          {characters.length === 0 && (
             <div className="flex flex-col items-center justify-center h-64 text-slate-700">
                <p className="text-sm font-bold uppercase tracking-widest">The Foundry is empty.</p>
                <p className="text-[10px] uppercase tracking-widest mt-2">Create your first cast member above.</p>
             </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-8 border-t border-white/5 bg-slate-900/50 backdrop-blur flex justify-end">
           <button 
             onClick={onClose}
             className="bg-white text-black font-black py-4 px-12 rounded-2xl hover:bg-slate-200 transition-all shadow-2xl shadow-white/5 uppercase text-xs tracking-widest"
           >
             Confirm Cast
           </button>
        </div>

      </div>
    </div>
  );
};

export default CastManagerModal;
