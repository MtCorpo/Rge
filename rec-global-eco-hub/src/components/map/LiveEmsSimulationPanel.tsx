import { useEffect, useMemo, useState } from 'react';
import {
  BatteryCharging,
  Pause,
  Play,
  RotateCcw,
  Save,
  Sun,
  Truck,
  Zap,
} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildEmsShiftSeries } from '../../data/seedData';
import type { FleetUnit } from '../../types';
import { clampNum, formatNumber } from '../../utils/format';

interface LiveEmsSimulationPanelProps {
  unit: FleetUnit;
  canPersist: boolean;
  onSaveSnapshot: (
    unitId: string,
    snapshot: Pick<
      FleetUnit,
      'batteryEvPct' | 'batteryLifepo4Pct' | 'batteryLifepo4Kwh' | 'solarOutputKw' | 'galLoadKw' | 'emsNetKw'
    >,
  ) => Promise<void>;
}

interface TelemetrySample {
  t: string;
  pv: number;
  gal: number;
  v2l: number;
  soc: number;
  ev: number;
}

type GalPreset = 'standby' | 'eco' | 'full';
type ChartView = 'realtime' | 'shift';

function parseRatedCapacityKwh(unit: FleetUnit): number {
  const match = unit.trailerSpec.match(/LiFePO4\s+(\d+(?:[.,]\d+)?)\s*kWh/i);
  if (match) {
    const val = Number(match[1].replace(',', '.'));
    if (Number.isFinite(val) && val > 10) return val;
  }
  if (unit.batteryLifepo4Pct > 5) {
    return Math.round((unit.batteryLifepo4Kwh / (unit.batteryLifepo4Pct / 100)) * 10) / 10;
  }
  return 92;
}

function parsePeakPvKw(unit: FleetUnit): number {
  const match = unit.trailerSpec.match(/PV\s+(\d+(?:[.,]\d+)?)\s*kWp/i);
  if (match) {
    const val = Number(match[1].replace(',', '.'));
    if (Number.isFinite(val) && val > 0.5) return val;
  }
  return 6.4;
}

function parseEvCapacityKwh(unit: FleetUnit): number {
  const match = unit.vehicleModel.match(/(\d+)\s*kWh/i);
  if (match) {
    const val = Number(match[1]);
    if (Number.isFinite(val) && val > 20) return val;
  }
  return 131;
}

function formatClockTime(date: Date): string {
  return date.toLocaleTimeString('pl-PL', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function LiveEmsSimulationPanel({
  unit,
  canPersist,
  onSaveSnapshot,
}: LiveEmsSimulationPanelProps) {
  const ratedLifepo4Kwh = useMemo(() => parseRatedCapacityKwh(unit), [unit]);
  const peakPvKw = useMemo(() => parsePeakPvKw(unit), [unit]);
  const evPackKwh = useMemo(() => parseEvCapacityKwh(unit), [unit]);

  const initialIrradiance = useMemo(
    () => clampNum(Math.round((unit.solarOutputKw / Math.max(1, peakPvKw)) * 100), 0, 100),
    [unit.solarOutputKw, peakPvKw],
  );

  const [isRunning, setIsRunning] = useState(true);
  const [irradiancePct, setIrradiancePct] = useState<number>(initialIrradiance);
  const [galTargetKw, setGalTargetKw] = useState<number>(unit.galLoadKw);
  const [v2lActive, setV2lActive] = useState<boolean>(false);
  const [chartView, setChartView] = useState<ChartView>('realtime');
  const [saving, setSaving] = useState(false);

  // Live simulated telemetry state
  const [simState, setSimState] = useState(() => ({
    solarKw: unit.solarOutputKw,
    galKw: unit.galLoadKw,
    v2lKw: 0,
    lifepo4Kwh: unit.batteryLifepo4Kwh,
    lifepo4Pct: unit.batteryLifepo4Pct,
    evPct: unit.batteryEvPct,
    packTempC: 26.4,
  }));

  const [history, setHistory] = useState<TelemetrySample[]>(() => {
    const now = Date.now();
    return Array.from({ length: 8 }, (_, idx) => {
      const stamp = new Date(now - (7 - idx) * 1500);
      const jitter = (idx % 2 === 0 ? 1 : -1) * 0.1;
      return {
        t: formatClockTime(stamp),
        pv: clampNum(Number((unit.solarOutputKw + jitter).toFixed(1)), 0, peakPvKw),
        gal: clampNum(Number((unit.galLoadKw - jitter).toFixed(1)), 0, 20),
        v2l: 0,
        soc: unit.batteryLifepo4Pct,
        ev: unit.batteryEvPct,
      };
    });
  });

  // Reset simulator when switching to a different unit
  useEffect(() => {
    const nextIrr = clampNum(Math.round((unit.solarOutputKw / Math.max(1, peakPvKw)) * 100), 0, 100);
    setIrradiancePct(nextIrr);
    setGalTargetKw(unit.galLoadKw);
    setV2lActive(false);
    setSimState({
      solarKw: unit.solarOutputKw,
      galKw: unit.galLoadKw,
      v2lKw: 0,
      lifepo4Kwh: unit.batteryLifepo4Kwh,
      lifepo4Pct: unit.batteryLifepo4Pct,
      evPct: unit.batteryEvPct,
      packTempC: 26.4,
    });
    const now = Date.now();
    setHistory(
      Array.from({ length: 8 }, (_, idx) => ({
        t: formatClockTime(new Date(now - (7 - idx) * 1500)),
        pv: unit.solarOutputKw,
        gal: unit.galLoadKw,
        v2l: 0,
        soc: unit.batteryLifepo4Pct,
        ev: unit.batteryEvPct,
      })),
    );
  }, [unit.id, unit.solarOutputKw, unit.galLoadKw, unit.batteryLifepo4Kwh, unit.batteryLifepo4Pct, unit.batteryEvPct, peakPvKw]);

  // Real-time simulation tick (client-side only; zero Firestore writes during tick)
  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      setSimState((prev) => {
        const pvNoise = (Math.random() - 0.5) * 0.28;
        const galNoise = (Math.random() - 0.5) * 0.35;
        const nextSolar = clampNum(
          Number(((peakPvKw * (irradiancePct / 100)) + pvNoise).toFixed(1)),
          0,
          peakPvKw,
        );
        const nextGal = clampNum(Number((galTargetKw + galNoise).toFixed(1)), 0.3, 18.0);

        // V2L Pro Power supplies up to 9.6 kW if EV battery > 20%
        const deficitBeforeV2l = Math.max(0, nextGal - nextSolar);
        const nextV2l =
          v2lActive && prev.evPct > 20
            ? clampNum(Number(Math.min(9.6, Math.max(2.4, deficitBeforeV2l + 1.5)).toFixed(1)), 0, 9.6)
            : 0;

        const netBusKw = nextSolar + nextV2l - nextGal;

        // Accelerated simulation step (~3 min simulated energy flow per 1.5s visual tick)
        const simHoursPerTick = 0.05;
        const nextKwh = clampNum(
          Number((prev.lifepo4Kwh + netBusKw * simHoursPerTick).toFixed(2)),
          0,
          ratedLifepo4Kwh,
        );
        const nextLifepo4Pct = clampNum(Math.round((nextKwh / ratedLifepo4Kwh) * 100), 0, 100);

        const nextEvKwh = clampNum(
          (prev.evPct / 100) * evPackKwh - nextV2l * simHoursPerTick,
          0,
          evPackKwh,
        );
        const nextEvPct = clampNum(Math.round((nextEvKwh / evPackKwh) * 100), 0, 100);
        const targetTemp = 24 + (nextGal / 16) * 8.5;
        const nextTemp = Number((prev.packTempC + (targetTemp - prev.packTempC) * 0.25).toFixed(1));

        setHistory((hist) => [
          ...hist.slice(-11),
          {
            t: formatClockTime(new Date()),
            pv: nextSolar,
            gal: nextGal,
            v2l: nextV2l,
            soc: nextLifepo4Pct,
            ev: nextEvPct,
          },
        ]);

        return {
          solarKw: nextSolar,
          galKw: nextGal,
          v2lKw: nextV2l,
          lifepo4Kwh: nextKwh,
          lifepo4Pct: nextLifepo4Pct,
          evPct: nextEvPct,
          packTempC: nextTemp,
        };
      });
    }, 1500);

    return () => window.clearInterval(timer);
  }, [isRunning, irradiancePct, galTargetKw, v2lActive, peakPvKw, ratedLifepo4Kwh, evPackKwh]);

  const netEmsKw = Number((simState.solarKw + simState.v2lKw - simState.galKw).toFixed(1));
  const busVoltageV = Number((50.2 + (simState.lifepo4Pct / 100) * 4.2).toFixed(1));
  const dcCurrentA = Number(((netEmsKw * 1000) / busVoltageV).toFixed(0));
  const ozeSharePct =
    simState.galKw > 0.1
      ? Math.min(100, Math.round((simState.solarKw / simState.galKw) * 100))
      : 100;

  const evAvailableKwh = Number(((simState.evPct / 100) * evPackKwh).toFixed(1));
  const evRangeKm = Math.round(evAvailableKwh * 2.85);

  const shiftSeries = useMemo(
    () =>
      buildEmsShiftSeries({
        ...unit,
        solarOutputKw: simState.solarKw,
        galLoadKw: simState.galKw,
        batteryLifepo4Pct: simState.lifepo4Pct,
        emsNetKw: netEmsKw,
      }),
    [unit, simState.solarKw, simState.galKw, simState.lifepo4Pct, netEmsKw],
  );

  const handleGalPreset = (preset: GalPreset) => {
    if (preset === 'standby') setGalTargetKw(1.0);
    if (preset === 'eco') setGalTargetKw(6.5);
    if (preset === 'full') setGalTargetKw(12.0);
  };

  const handleReset = () => {
    setIrradiancePct(initialIrradiance);
    setGalTargetKw(unit.galLoadKw);
    setV2lActive(false);
    setSimState({
      solarKw: unit.solarOutputKw,
      galKw: unit.galLoadKw,
      v2lKw: 0,
      lifepo4Kwh: unit.batteryLifepo4Kwh,
      lifepo4Pct: unit.batteryLifepo4Pct,
      evPct: unit.batteryEvPct,
      packTempC: 26.4,
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveSnapshot(unit.id, {
        batteryEvPct: simState.evPct,
        batteryLifepo4Pct: simState.lifepo4Pct,
        batteryLifepo4Kwh: Number(simState.lifepo4Kwh.toFixed(1)),
        solarOutputKw: simState.solarKw,
        galLoadKw: simState.galKw,
        emsNetKw: netEmsKw,
      });
    } finally {
      setSaving(false);
    }
  };

  const lifepo4StateLabel =
    netEmsKw > 0.2 ? 'Ładowanie' : netEmsKw < -0.2 ? 'Rozładowanie' : 'Buforowanie';
  const lifepo4ToneClass =
    simState.lifepo4Pct >= 40
      ? 'bg-emerald-500'
      : simState.lifepo4Pct >= 20
        ? 'bg-amber-500'
        : 'bg-red-500';

  return (
    <div className="space-y-4">
      {/* Live Simulation Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#252C37]">
        <div>
          <h3 className="text-xs font-semibold text-[#E6EBF1]">Symulator telemetrii EMS i floty EV</h3>
          <p className="text-[11px] text-[#7D8A9C]">
            {isRunning ? 'Strumień aktywny (odświeżanie 1,5 s)' : 'Symulacja wstrzymana'}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
              isRunning
                ? 'bg-[#1D2531] text-[#E6EBF1] border-[#343E4D] hover:bg-[#273242]'
                : 'bg-emerald-600 text-white border-emerald-500 hover:bg-emerald-500'
            }`}
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isRunning ? 'Pauza' : 'Start'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="Przywróć bazowy odczyt jednostki"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#161B23] hover:bg-[#202733] text-[#CBD5E1] border border-[#2B3442] rounded transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          {canPersist && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              title="Zastosuj bieżący stan symulacji jako snapshot jednostki"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Zapis...' : 'Zapisz'}
            </button>
          )}
        </div>
      </div>

      {/* Primary Real-Time Telemetry Metrics */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-[#161B23] border border-[#252C37] rounded-md p-3">
          <div className="flex items-center justify-between text-[11px] text-[#94A0B2]">
            <span>OZE PV</span>
            <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
          </div>
          <div className="font-mono text-base font-semibold text-[#E6EBF1] tabular-nums mt-1">
            {formatNumber(simState.solarKw, 1)} <span className="text-[11px] font-normal text-[#94A0B2]">kW</span>
          </div>
          <div className="text-[10px] font-mono text-[#7D8A9C] tabular-nums mt-0.5">
            {irradiancePct}% z {formatNumber(peakPvKw, 1)} kWp
          </div>
        </div>

        <div className="bg-[#161B23] border border-[#252C37] rounded-md p-3">
          <div className="flex items-center justify-between text-[11px] text-[#94A0B2]">
            <span>GAL Load</span>
            <Zap className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
          </div>
          <div className="font-mono text-base font-semibold text-[#E6EBF1] tabular-nums mt-1">
            {formatNumber(simState.galKw, 1)} <span className="text-[11px] font-normal text-[#94A0B2]">kW</span>
          </div>
          <div className="text-[10px] font-mono text-[#7D8A9C] tabular-nums mt-0.5">
            OZE pokrywa {ozeSharePct}%
          </div>
        </div>

        <div className="bg-[#161B23] border border-[#252C37] rounded-md p-3">
          <div className="flex items-center justify-between text-[11px] text-[#94A0B2]">
            <span>Bilans EMS</span>
            <BatteryCharging
              className={`w-3.5 h-3.5 ${netEmsKw >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}
              aria-hidden="true"
            />
          </div>
          <div
            className={`font-mono text-base font-semibold tabular-nums mt-1 ${
              netEmsKw >= 0 ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {netEmsKw >= 0 ? `+${formatNumber(netEmsKw, 1)}` : formatNumber(netEmsKw, 1)}{' '}
            <span className="text-[11px] font-normal text-[#94A0B2]">kW</span>
          </div>
          <div className="text-[10px] font-mono text-[#7D8A9C] tabular-nums mt-0.5">
            {lifepo4StateLabel}
          </div>
        </div>
      </div>

      {/* Live LiFePO4 Battery & Ford F-150 EV Status Bars */}
      <div className="bg-[#0F1318] border border-[#252C37] rounded-md p-3.5 space-y-3.5 text-xs">
        {/* LiFePO4 storage */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-medium text-[#E6EBF1]">Magazyn LiFePO4 przyczepy</span>
            <span className="font-mono font-semibold text-[#E6EBF1] tabular-nums">
              {simState.lifepo4Pct}% · {formatNumber(simState.lifepo4Kwh, 1)} / {formatNumber(ratedLifepo4Kwh, 0)} kWh
            </span>
          </div>
          <div className="h-2 bg-[#1A2029] rounded-sm overflow-hidden">
            <div
              className={`h-full transition-transform duration-300 origin-left ${lifepo4ToneClass}`}
              style={{ transform: `scaleX(${Math.max(0.01, simState.lifepo4Pct / 100)})` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-[#7D8A9C] tabular-nums">
            <span>
              Szyna {busVoltageV} V DC · {dcCurrentA >= 0 ? `+${dcCurrentA}` : dcCurrentA} A
            </span>
            <span>Temp. ogniw {simState.packTempC}°C</span>
          </div>
        </div>

        {/* Ford F-150 Lightning EV Fleet Metrics */}
        <div className="pt-3 border-t border-[#1E242E] space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#E6EBF1]">
              <Truck className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
              {unit.vehicleModel.split('(')[0].trim()}
            </span>
            <span className="font-mono font-semibold text-[#E6EBF1] tabular-nums">
              {simState.evPct}% · ~{evRangeKm} km zasięgu
            </span>
          </div>
          <div className="h-2 bg-[#1A2029] rounded-sm overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-transform duration-300 origin-left"
              style={{ transform: `scaleX(${Math.max(0.01, simState.evPct / 100)})` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-[#7D8A9C] tabular-nums">
            <span>Energia trakcyjna {formatNumber(evAvailableKwh, 1)} / {evPackKwh} kWh</span>
            <span className={v2lActive ? 'text-amber-300' : 'text-[#7D8A9C]'}>
              V2L Pro Power: {v2lActive ? `${formatNumber(simState.v2lKw, 1)} kW` : 'Czuwanie'}
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Scenario Controls */}
      <div className="bg-[#0F1318] border border-[#252C37] rounded-md p-3.5 space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-medium text-[#E6EBF1]">Parametry symulacji obciążenia i OZE</span>
          <span className="font-mono text-[11px] text-[#7D8A9C] tabular-nums">
            {netEmsKw >= 0
              ? `Do 100%: ${formatNumber((ratedLifepo4Kwh - simState.lifepo4Kwh) / Math.max(0.5, netEmsKw), 1)} h`
              : `Autonomia: ${formatNumber(simState.lifepo4Kwh / Math.max(0.5, Math.abs(netEmsKw)), 1)} h`}
          </span>
        </div>

        {/* PV Irradiance control */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#94A0B2]">Nasłonecznienie OZE (PV)</span>
            <span className="font-mono text-amber-400 tabular-nums">{irradiancePct}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={irradiancePct}
            aria-label="Nasłonecznienie OZE"
            onChange={(e) => setIrradiancePct(Number(e.target.value))}
            className="w-full accent-amber-500 cursor-pointer"
          />
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { label: 'Pełne słońce', val: 95 },
              { label: 'Zachmurzenie', val: 45 },
              { label: 'Zmierzch', val: 10 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setIrradiancePct(p.val)}
                className={`py-1 px-2 text-[11px] rounded border transition-colors cursor-pointer ${
                  Math.abs(irradiancePct - p.val) <= 8
                    ? 'bg-[#222A36] border-amber-500/50 text-[#E6EBF1]'
                    : 'bg-[#161B23] border-[#252C37] text-[#94A0B2] hover:text-[#E6EBF1]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* GAL Enegajzer Load control */}
        <div className="space-y-1.5 pt-2 border-t border-[#1E242E]">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#94A0B2]">Moc robocza GAL Enegajzer</span>
            <span className="font-mono text-sky-400 tabular-nums">{formatNumber(galTargetKw, 1)} kW</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={16}
            step={0.5}
            value={galTargetKw}
            aria-label="Moc robocza GAL Enegajzer"
            onChange={(e) => setGalTargetKw(Number(e.target.value))}
            className="w-full accent-sky-400 cursor-pointer"
          />
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'standby', label: 'Czuwanie (1 kW)' },
                { id: 'eco', label: 'Eco (6,5 kW)' },
                { id: 'full', label: 'Prasa (12 kW)' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleGalPreset(mode.id)}
                className="py-1 px-2 text-[11px] rounded border bg-[#161B23] hover:bg-[#1E2530] border-[#252C37] text-[#CBD5E1] transition-colors cursor-pointer whitespace-nowrap truncate"
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        {/* Ford F-150 V2L Boost Toggle */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#1E242E]">
          <div className="min-w-0">
            <div className="text-[#E6EBF1] font-medium">Zasilanie awaryjne V2L (F-150 Pro Power)</div>
            <div className="text-[11px] text-[#7D8A9C]">
              Przekazuje do 9,6 kW z akumulatora EV na szynę przyczepy
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={v2lActive}
            onClick={() => setV2lActive((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              v2lActive
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'bg-[#161B23] text-[#94A0B2] border-[#2B3442] hover:text-[#E6EBF1]'
            }`}
          >
            {v2lActive ? 'V2L Aktywne' : 'Włącz V2L'}
          </button>
        </div>
      </div>

      {/* Live Chart Switcher */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-[#E6EBF1]">Przebieg mocy i poziomu SoC</h3>
          <div className="flex items-center p-0.5 bg-[#0F1318] border border-[#252C37] rounded text-[11px]">
            <button
              type="button"
              onClick={() => setChartView('realtime')}
              className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                chartView === 'realtime' ? 'bg-[#222A36] text-[#E6EBF1]' : 'text-[#94A0B2]'
              }`}
            >
              Strumień live
            </button>
            <button
              type="button"
              onClick={() => setChartView('shift')}
              className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                chartView === 'shift' ? 'bg-[#222A36] text-[#E6EBF1]' : 'text-[#94A0B2]'
              }`}
            >
              Profil 8h
            </button>
          </div>
        </div>

        <div className="h-52 w-full bg-[#0F1318] border border-[#252C37] rounded-md p-2">
          <ResponsiveContainer width="100%" height="100%">
            {chartView === 'realtime' ? (
              <ComposedChart data={history} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="#1E2530" strokeDasharray="3 3" />
                <XAxis dataKey="t" stroke="#667387" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="kw" stroke="#667387" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="pct" orientation="right" domain={[0, 100]} hide />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#12161C',
                    borderColor: '#2B3442',
                    fontSize: '11px',
                    color: '#E6EBF1',
                  }}
                />
                <Area
                  yAxisId="kw"
                  type="monotone"
                  dataKey="pv"
                  name="Generacja PV (kW)"
                  fill="#F59E0B"
                  fillOpacity={0.18}
                  stroke="#F59E0B"
                  strokeWidth={2}
                  isAnimationActive={false}
                />
                <Area
                  yAxisId="kw"
                  type="monotone"
                  dataKey="gal"
                  name="Obciążenie GAL (kW)"
                  fill="#38BDF8"
                  fillOpacity={0.14}
                  stroke="#38BDF8"
                  strokeWidth={2}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="pct"
                  type="monotone"
                  dataKey="soc"
                  name="LiFePO4 SoC (%)"
                  stroke="#10B981"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="pct"
                  type="monotone"
                  dataKey="ev"
                  name="F-150 EV SoC (%)"
                  stroke="#A855F7"
                  strokeWidth={1.5}
                  strokeDasharray="4 2"
                  dot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            ) : (
              <ComposedChart data={shiftSeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="#1E2530" strokeDasharray="3 3" />
                <XAxis dataKey="hour" stroke="#667387" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="kw" stroke="#667387" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="pct" orientation="right" domain={[0, 100]} hide />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#12161C',
                    borderColor: '#2B3442',
                    fontSize: '11px',
                    color: '#E6EBF1',
                  }}
                />
                <Area
                  yAxisId="kw"
                  type="monotone"
                  dataKey="pv"
                  name="Generacja PV (kW)"
                  fill="#F59E0B"
                  fillOpacity={0.18}
                  stroke="#F59E0B"
                  strokeWidth={2}
                />
                <Area
                  yAxisId="kw"
                  type="monotone"
                  dataKey="gal"
                  name="Obciążenie GAL (kW)"
                  fill="#38BDF8"
                  fillOpacity={0.14}
                  stroke="#38BDF8"
                  strokeWidth={2}
                />
                <Line
                  yAxisId="pct"
                  type="monotone"
                  dataKey="soc"
                  name="LiFePO4 SoC (%)"
                  stroke="#10B981"
                  strokeWidth={2}
                  dot={false}
                />
              </ComposedChart>
            )}
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#94A0B2]">
          <span><span className="text-amber-400 font-semibold">—</span> PV OZE</span>
          <span><span className="text-sky-400 font-semibold">—</span> GAL Enegajzer</span>
          <span><span className="text-emerald-400 font-semibold">—</span> LiFePO4 (%)</span>
          {chartView === 'realtime' && (
            <span><span className="text-purple-400 font-semibold">--</span> F-150 EV (%)</span>
          )}
        </div>
      </div>
    </div>
  );
}
