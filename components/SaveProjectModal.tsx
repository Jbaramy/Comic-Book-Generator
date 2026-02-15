
import React, { useState } from 'react';

interface SaveProjectModalProps {
  initialFilename: string;
  onConfirm: (filename: string) => void;
  onCancel: () => void;
}

const SaveProjectModal: React.FC<SaveProjectModalProps> = ({ initialFilename, onConfirm, onCancel }) => {
  const [filename, setFilename] = useState(initialFilename);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={onCancel}></div>
      <div className="relative bg-slate-900 border border-white/10 p-8 rounded-3xl shadow-2xl w-full max-w-md animate-in zoom-in-95">
        <h2 className="text-xl font-black text-white uppercase tracking-widest mb-2">Save Project</h2>
        <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mb-6">Enter filename for your studio archive</p>
        
        <div className="space-y-2 mb-8">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Filename</label>
            <div className="flex items-center bg-slate-950 border border-white/10 rounded-xl px-4 py-3 focus-within:border-indigo-500 transition-colors">
                <input 
                    type="text" 
                    value={filename}
                    onChange={(e) => setFilename(e.target.value)}
                    className="flex-1 bg-transparent text-white text-sm font-bold outline-none placeholder-slate-700"
                    placeholder="project_name"
                    autoFocus
                    onKeyDown={(e) => e.key === 'Enter' && onConfirm(filename)}
                />
                <span className="text-slate-600 text-xs font-bold ml-2">.json</span>
            </div>
        </div>

        <div className="flex gap-3">
            <button onClick={onCancel} className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-400 font-black rounded-xl uppercase text-[10px] tracking-widest transition-all">Cancel</button>
            <button onClick={() => onConfirm(filename)} className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-xl uppercase text-[10px] tracking-widest transition-all shadow-lg shadow-indigo-500/20">Save File</button>
        </div>
      </div>
    </div>
  );
};

export default SaveProjectModal;
