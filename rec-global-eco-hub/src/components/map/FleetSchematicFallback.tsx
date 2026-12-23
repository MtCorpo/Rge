import { useMemo } from 'react';
import { FLEET_STATUS_LABELS, type FleetStatus, type FleetUnit } from '../../types';

interface FleetSchematicFallbackProps {
  units: FleetUnit[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  reason?: string;
}

const STATUS_COLOR: Record<FleetStatus, string> = {
  active: '#10B981',
  transit: '#38BDF8',
  charging: '#F59E0B',
  standby: '#94A0B2',
  maintenance: '#EF4444',
};

// Poland bounding box projection for graceful fallback when Google Maps tiles are unavailable
const LAT_MIN = 49.0;
const LAT_MAX = 54.95;
const LNG_MIN = 14.05;
const LNG_MAX = 24.2;

export function FleetSchematicFallback({
  units,
  selectedId,
  onSelect,
  reason,
}: FleetSchematicFallbackProps) {
  const projected = useMemo(
    () =>
      units.map((u) => {
        const x = ((u.lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * 820 + 90;
        const y = ((LAT_MAX - u.lat) / (LAT_MAX - LAT_MIN)) * 520 + 40;
        return { unit: u, x: Math.max(60, Math.min(940, x)), y: Math.max(40, Math.min(560, y)) };
      }),
    [units],
  );

  return (
    <div className="relative w-full h-full bg-[#0D1117] overflow-hidden select-none">
      <svg
        viewBox="0 0 1000 600"
        className="w-full h-full object-cover"
        aria-label="Schematyczna mapa operacyjna Polski"
      >
        <defs>
          <pattern id="rge-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1B222C" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1000" height="600" fill="url(#rge-grid)" />

        {/* Simplified Poland contour for spatial reference */}
        <path
          d="M 145 145 L 250 112 L 405 70 L 490 95 L 555 82 L 735 90 L 820 118 L 860 220 L 895 315 L 870 430 L 820 515 L 710 532 L 580 545 L 485 520 L 385 480 L 295 452 L 195 390 L 142 300 L 118 225 Z"
          fill="#121820"
          stroke="#2A3443"
          strokeWidth="2"
        />

        {/* Inter-hub corridors */}
        <g stroke="#243040" strokeWidth="1.2" strokeDasharray="4 6">
          <line x1="654" y1="270" x2="574" y2="466" />
          <line x1="654" y1="270" x2="335" y2="260" />
          <line x1="654" y1="270" x2="468" y2="92" />
          <line x1="574" y1="466" x2="325" y2="380" />
          <line x1="574" y1="466" x2="492" y2="450" />
          <line x1="335" y1="260" x2="325" y2="380" />
        </g>

        {/* Coordinate labels */}
        <g fill="#4F5C6E" fontSize="11" fontFamily="JetBrains Mono, monospace">
          <text x="16" y="582">49.0°N 14.0°E</text>
          <text x="875" y="24">55.0°N 24.2°E</text>
        </g>

        {/* Unit markers */}
        {projected.map(({ unit, x, y }) => {
          const isSelected = unit.id === selectedId;
          const color = STATUS_COLOR[unit.status];
          return (
            <g
              key={unit.id}
              transform={`translate(${x}, ${y})`}
              onClick={() => onSelect(unit.id)}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`${unit.code} ${unit.city} — ${FLEET_STATUS_LABELS[unit.status]}`}
            >
              {isSelected && (
                <circle r="26" fill={color} fillOpacity="0.16" stroke={color} strokeWidth="1.5" />
              )}
              <circle r="9" fill="#0B0D10" stroke={color} strokeWidth="3" />
              <g transform="translate(14, -18)">
                <rect
                  width="112"
                  height="36"
                  rx="4"
                  fill={isSelected ? '#1B2430' : '#12161C'}
                  stroke={isSelected ? color : '#2D3746'}
                  strokeWidth={isSelected ? 1.5 : 1}
                />
                <text
                  x="8"
                  y="15"
                  fill="#E6EBF1"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {unit.code} · {unit.shiftProgress}%
                </text>
                <text
                  x="8"
                  y="28"
                  fill="#94A0B2"
                  fontSize="10"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {unit.city}
                </text>
              </g>
            </g>
          );
        })}
      </svg>

      {reason && (
        <div className="absolute bottom-4 left-4 right-4 sm:right-auto max-w-md bg-[#12161C]/95 border border-[#2B3442] rounded-md px-3.5 py-2.5 text-xs text-[#94A0B2]">
          {reason}
        </div>
      )}
    </div>
  );
}
