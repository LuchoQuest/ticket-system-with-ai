import { useEffect } from 'react';

interface TicketDetailSkeletonProps {
  onClose: () => void;
}

const SkeletonLine = ({ className }: { className: string }) => (
  <div className={`rounded-md bg-gray-200/80 ${className}`} />
);

export default function TicketDetailSkeleton({ onClose }: TicketDetailSkeletonProps) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleEscape);
    };
  }, [onClose]);

  return (
    <div className="h-full flex flex-col bg-white text-left" role="status" aria-label="Cargando detalles del ticket">
      <header className="flex-shrink-0 px-5 sm:px-6 py-4 border-b border-gray-100">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 animate-pulse">
            <div className="flex items-center gap-2 mb-2">
              <SkeletonLine className="h-3 w-20" />
              <SkeletonLine className="h-5 w-16 rounded-full" />
            </div>
            <SkeletonLine className="h-5 w-4/5" />
            <SkeletonLine className="h-5 w-2/5 mt-2 sm:hidden" />
          </div>
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="w-9 h-9 inline-flex items-center justify-center text-gray-400 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition focus:outline-none focus:ring-2 focus:ring-[#F35B04]/30"
            aria-label="Cerrar detalles del ticket"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="m18 6-12 12M6 6l12 12" />
            </svg>
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-hidden bg-slate-50/60">
        <div className="p-5 sm:p-6 space-y-5 animate-pulse">
          <div className="rounded-xl border border-orange-100 bg-orange-50/60 p-4 flex gap-3">
            <div className="w-8 h-8 rounded-lg bg-orange-100 flex-shrink-0" />
            <div className="flex-1">
              <SkeletonLine className="h-3 w-36 mb-3 bg-orange-100" />
              <SkeletonLine className="h-3 w-full bg-orange-100" />
              <SkeletonLine className="h-3 w-3/4 mt-2 bg-orange-100" />
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex justify-between mb-5">
              <div>
                <SkeletonLine className="h-4 w-20" />
                <SkeletonLine className="h-3 w-40 mt-2" />
              </div>
              <SkeletonLine className="h-4 w-16" />
            </div>
            <div className="rounded-lg bg-gray-100 p-4 space-y-3">
              <SkeletonLine className="h-3 w-full" />
              <SkeletonLine className="h-3 w-11/12" />
              <SkeletonLine className="h-3 w-2/3" />
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <SkeletonLine className="h-4 w-32 mb-2" />
            <SkeletonLine className="h-3 w-64 mb-5" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[0, 1, 2, 3].map(item => (
                <div key={item}>
                  <SkeletonLine className="h-3 w-20 mb-2" />
                  <SkeletonLine className="h-10 w-full rounded-lg" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <span className="sr-only">Cargando información del ticket…</span>
    </div>
  );
}
