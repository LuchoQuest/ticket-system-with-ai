import { useEffect } from 'react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastProps {
  message: string;
  type: ToastType;
  visible: boolean;
  onClose: () => void;
  duration?: number;
}

export default function Toast({ message, type, visible, onClose, duration = 4000 }: ToastProps) {
  useEffect(() => {
    if (visible) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [visible, duration, onClose]);

  if (!visible) return null;

  const bgColors = {
    success: 'bg-[#e8f8ef] border-l-[#00a24c] text-[#155724]',
    error: 'bg-[#fdecee] border-l-[#dc3545] text-[#842029]',
    info: 'bg-[#e8f1ff] border-l-[#0d6efd] text-[#0c3c78]',
    warning: 'bg-[#fff6e6] border-l-[#f59e0b] text-[#7a4f00]'
  };

  const iconColors = {
    success: 'text-[#00a24c]',
    error: 'text-[#dc3545]',
    info: 'text-[#0d6efd]',
    warning: 'text-[#f59e0b]'
  };

  return (
    <div className="fixed top-[80px] right-[20px] z-[1050] max-w-[400px] w-full pointer-events-none transition-all duration-300 animate-slide-in">
      <div
        className={`flex items-start gap-3 p-4 rounded-lg bg-white shadow-xl border-l-4 pointer-events-auto ${bgColors[type]}`}
      >
        <div className={`flex-shrink-0 text-xl mt-0.5 ${iconColors[type]}`}>
          {type === 'success' && (
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
          )}
          {type === 'error' && (
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>
          )}
          {type === 'info' && (
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
          )}
          {type === 'warning' && (
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
          )}
        </div>

        <div className="flex-1 min-w-0 text-left">
          <span className="text-sm font-medium">{message}</span>
        </div>

        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 focus:outline-none flex-shrink-0 cursor-pointer"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>
    </div>
  );
}
