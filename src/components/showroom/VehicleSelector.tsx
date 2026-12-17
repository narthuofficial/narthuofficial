import React from 'react';
import { Check, Flag } from 'lucide-react';
import { audioManager } from '../../audio/AudioManager';
import { VehicleDefinition } from '../../vehicle/VehicleRegistry';

export interface VehicleSelectorProps {
  browsedVehicle: VehicleDefinition;
  selectedVehicle: VehicleDefinition;
  onSelectVehicle: () => void;
  onStartRace: () => void;
}

export const VehicleSelector: React.FC<VehicleSelectorProps> = ({
  browsedVehicle,
  selectedVehicle,
  onSelectVehicle,
  onStartRace,
}) => {
  const isSelected = browsedVehicle.id === selectedVehicle.id;

  return (
    <div className="pointer-events-auto bg-[#070b18]/88 border border-fuchsia-400/28 rounded-2xl p-4 sm:p-5 shadow-[0_0_36px_rgba(217,70,239,0.14)] w-full lg:w-[348px] shrink-0 flex flex-col justify-between gap-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] text-slate-400">Active Garage Selection</div>
          <div className="text-sm font-semibold text-slate-50 mt-0.5 truncate">
            {selectedVehicle.shortName}
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 text-xs font-mono font-semibold tracking-wider whitespace-nowrap shrink-0 ${
            isSelected ? 'text-cyan-300' : 'text-amber-300'
          }`}
        >
          {isSelected && <Check className="w-3.5 h-3.5" />}
          <span>{isSelected ? 'SELECTED' : 'PREVIEW'}</span>
        </span>
      </div>

      <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5">
        <button
          type="button"
          onMouseEnter={() => audioManager.playUi('hover')}
          onClick={() => {
            audioManager.playUi('select');
            onSelectVehicle();
          }}
          className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold tracking-wide rounded-xl border transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
            isSelected
              ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/65 shadow-[0_0_20px_rgba(34,211,238,0.22)]'
              : 'bg-white/8 hover:bg-fuchsia-500/18 text-slate-100 border-white/18 hover:border-fuchsia-400/65 hover:shadow-[0_0_20px_rgba(217,70,239,0.22)]'
          }`}
        >
          <Check className="w-4 h-4" />
          <span>{isSelected ? 'VEHICLE SELECTED' : 'SELECT VEHICLE'}</span>
        </button>

        <button
          type="button"
          onMouseEnter={() => audioManager.playUi('hover')}
          onClick={() => {
            audioManager.playUi('launch');
            onStartRace();
          }}
          className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-xs sm:text-sm font-bold tracking-wide text-slate-950 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 hover:from-amber-300 hover:via-orange-300 hover:to-amber-400 rounded-xl shadow-[0_0_26px_rgba(245,158,11,0.36)] hover:shadow-[0_0_32px_rgba(251,146,60,0.52)] hover:scale-[1.01] active:scale-[0.99] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          <Flag className="w-4 h-4" />
          <span>START RACE</span>
        </button>
      </div>
    </div>
  );
};
