import React from 'react';
import { VehicleDefinition } from '../../vehicle/VehicleRegistry';

export interface VehicleSpecificationsProps {
  vehicle: VehicleDefinition;
}

const STAT_ROWS: Array<{
  key: keyof VehicleDefinition['specs'];
  label: string;
  barGradient: string;
}> = [
  {
    key: 'maxSpeed',
    label: 'Max Speed',
    barGradient: 'linear-gradient(90deg, #06b6d4 0%, #3b82f6 100%)',
  },
  {
    key: 'acceleration',
    label: 'Acceleration',
    barGradient: 'linear-gradient(90deg, #8b5cf6 0%, #ec4899 100%)',
  },
  {
    key: 'handling',
    label: 'Handling',
    barGradient: 'linear-gradient(90deg, #22d3ee 0%, #a855f7 100%)',
  },
  {
    key: 'braking',
    label: 'Braking',
    barGradient: 'linear-gradient(90deg, #f59e0b 0%, #fb7185 100%)',
  },
];

export const VehicleSpecifications: React.FC<VehicleSpecificationsProps> = ({
  vehicle,
}) => {
  return (
    <section
      aria-label="Vehicle Specifications"
      className="pointer-events-auto bg-[#070b18]/88 border border-cyan-400/28 rounded-2xl p-4 sm:p-5 shadow-[0_0_36px_rgba(6,182,212,0.14)] w-full lg:max-w-2xl"
    >
      {/* Header Metadata (Clean unboxed typography with · separators) */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-white/10">
        <div>
          <div className="flex flex-wrap items-center gap-x-2 text-xs font-medium text-cyan-300">
            <span className="font-mono tabular-nums">Unit {vehicle.code}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>{vehicle.category}</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-50 tracking-tight mt-0.5">
            {vehicle.name}
          </h2>
        </div>

        <div className="text-left sm:text-right">
          <div className="text-[11px] text-slate-400">Peak Velocity</div>
          <div className="font-mono tabular-nums text-sm font-semibold text-amber-300">
            {vehicle.maxSpeedText}
          </div>
        </div>
      </div>

      {/* Technical Specs + Animated Neon Performance Bars */}
      <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
          <div>
            <dt className="text-[11px] text-slate-400">Engine / Drive</dt>
            <dd className="font-medium text-slate-100 mt-0.5 leading-snug">
              {vehicle.engineType}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-400">Wheelbase</dt>
            <dd className="font-mono tabular-nums font-medium text-slate-100 mt-0.5">
              {vehicle.wheelbaseText}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-400">Dimensions (1:1)</dt>
            <dd className="font-mono tabular-nums font-medium text-slate-100 mt-0.5">
              {vehicle.dimensionsText}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-400">Tires</dt>
            <dd className="font-medium text-slate-100 mt-0.5 leading-snug">
              {vehicle.tiresText}
            </dd>
          </div>
        </dl>

        <div className="flex flex-col justify-between gap-2">
          {STAT_ROWS.map((row) => {
            const value = vehicle.specs[row.key];
            return (
              <div key={row.key}>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-300 font-medium">{row.label}</span>
                  <span className="font-mono tabular-nums text-slate-100 font-semibold">
                    {value}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500 ease-out"
                    style={{
                      width: `${value}%`,
                      background: row.barGradient,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
