
import React from 'react';

interface UserSettingsModalProps {
  user: { email: string; id: string };
  onLogout: () => void;
  onClose: () => void;
}

const UserSettingsModal: React.FC<UserSettingsModalProps> = ({ user, onLogout, onClose }) => {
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
