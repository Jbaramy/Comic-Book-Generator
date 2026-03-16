
import React from 'react';

interface UserSettingsModalProps {
  user: { email: string; id: string };
  isPro: boolean;
  onTogglePro: () => void;
  onLogout: () => void;
  onClose: () => void;
}

const UserSettingsModal: React.FC<UserSettingsModalProps> = ({ user, isPro, onTogglePro, onLogout, onClose }) => {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      ></div>

      {/* Modal Content */}
      <div className="relative w-full max-w-sm bg-slate-900 border border-white/10 rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
        <div className="p-8 space-y-8">
          <div className="flex items-center justify-between">
             <h2 className="display-font text-2xl font-black text-white uppercase tracking-tight">Creator Profile</h2>
             <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
             </button>
          </div>

          <div className="space-y-6">
            <div className="space-y-2">
               <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Registered Identity</label>
               <div className="bg-slate-950 border border-white/5 rounded-2xl p-4 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-xs font-black text-white shadow-lg">
                    {user.email.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-sm font-bold text-white truncate">{user.email}</span>
               </div>
            </div>

            <div className="space-y-4">
               <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Studio Tier</label>
               <button 
                onClick={onTogglePro}
                className={`w-full p-4 rounded-2xl border transition-all flex items-center justify-between group ${isPro ? 'bg-indigo-600/10 border-indigo-500/50' : 'bg-slate-950 border-white/5 hover:border-white/10'}`}
               >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${isPro ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-500'}`}>
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" /></svg>
                    </div>
                    <div className="text-left">
                      <p className={`text-xs font-black uppercase tracking-widest ${isPro ? 'text-indigo-400' : 'text-slate-400'}`}>{isPro ? 'Pro Mode Active' : 'Standard Tier'}</p>
                      <p className="text-[10px] text-slate-500 font-bold">{isPro ? 'Using Gemini 3.1 Pro' : 'Upgrade for 4K Renders'}</p>
                    </div>
                  </div>
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${isPro ? 'border-indigo-500 bg-indigo-500' : 'border-slate-800'}`}>
                    {isPro && <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-white" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>}
                  </div>
               </button>
               {isPro && (
                 <p className="text-[9px] text-slate-500 text-center px-4 italic">
                   Note: Pro mode uses your own API key from Google AI Studio. 
                   <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noreferrer" className="text-indigo-400 hover:underline ml-1">Learn more about billing.</a>
                 </p>
               )}
            </div>

            <div className="space-y-2">
               <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Studio ID</label>
               <div className="bg-slate-950 border border-white/5 rounded-2xl p-4">
                  <span className="text-xs font-mono text-slate-400 break-all">{user.id}</span>
               </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/5">
            <button 
              onClick={() => { onLogout(); onClose(); }}
              className="w-full py-4 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white font-black rounded-xl uppercase tracking-widest text-xs transition-all border border-red-500/20 flex items-center justify-center gap-2"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserSettingsModal;
