import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { audioManager } from '../../audio/AudioManager';

export interface VehicleNavigationProps {
  currentIndex: number;
  totalCount: number;
  vehicleName: string;
  onPrevious: () => void;
  onNext: () => void;
}

export const VehicleNavigation: React.FC<VehicleNavigationProps> = ({
  currentIndex,
  totalCount,
  vehicleName,
  onPrevious,
  onNext,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        audioManager.playUi('preview');
        onPrevious();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        audioManager.playUi('preview');
        onNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPrevious, onNext]);

  return (
    <>
      {/* Left Arrow Button (<) */}
      <button
        type="button"
        onMouseEnter={() => audioManager.playUi('hover')}
        onClick={() => {
          audioManager.playUi('preview');
          onPrevious();
        }}
        title="Previous Vehicle (Arrow Left)"
        aria-label={`Previous vehicle from ${vehicleName}`}
        className="pointer-events-auto fixed left-4 sm:left-6 top-1/2 -translate-y-1/2 z-20 w-12 h-16 sm:w-14 sm:h-20 flex flex-col items-center justify-center rounded-xl bg-[#070b18]/88 hover:bg-[#0d162c] border border-cyan-400/35 hover:border-cyan-300 text-slate-100 hover:text-cyan-300 shadow-[0_0_24px_rgba(6,182,212,0.20)] hover:shadow-[0_0_28px_rgba(34,211,238,0.42)] hover:scale-105 active:scale-95 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <ChevronLeft className="w-6 h-6 sm:w-7 sm:h-7" />
        <span className="text-[10px] font-mono tracking-wider text-cyan-400/80 mt-0.5">&lt;</span>
      </button>

      {/* Right Arrow Button (>) */}
      <button
        type="button"
        onMouseEnter={() => audioManager.playUi('hover')}
        onClick={() => {
          audioManager.playUi('preview');
          onNext();
        }}
        title="Next Vehicle (Arrow Right)"
        aria-label={`Next vehicle from ${vehicleName}`}
        className="pointer-events-auto fixed right-4 sm:right-6 top-1/2 -translate-y-1/2 z-20 w-12 h-16 sm:w-14 sm:h-20 flex flex-col items-center justify-center rounded-xl bg-[#070b18]/88 hover:bg-[#0d162c] border border-fuchsia-400/35 hover:border-fuchsia-300 text-slate-100 hover:text-fuchsia-300 shadow-[0_0_24px_rgba(217,70,239,0.20)] hover:shadow-[0_0_28px_rgba(232,121,249,0.42)] hover:scale-105 active:scale-95 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400"
      >
        <ChevronRight className="w-6 h-6 sm:w-7 sm:h-7" />
        <span className="text-[10px] font-mono tracking-wider text-fuchsia-400/80 mt-0.5">&gt;</span>
      </button>

      <div className="sr-only" aria-live="polite">
        Showing {vehicleName} ({currentIndex + 1} of {totalCount})
      </div>
    </>
  );
};
