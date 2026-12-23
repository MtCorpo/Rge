import { useEffect, useMemo, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  Grid2X2,
  Map as MapIcon,
  Pause,
  Play,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FLEET_STATUS_LABELS, type FleetStatus, type FleetUnit } from '../../types';
import { formatNumber } from '../../utils/format';
import { SafeImage } from '../SafeImage';
import { FleetSchematicFallback } from './FleetSchematicFallback';
import { UnitInspectorPanel } from './UnitInspectorPanel';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

const STATUS_DOT_COLOR: Record<FleetStatus, string> = {
  active: '#10B981',
  transit: '#38BDF8',
  charging: '#F59E0B',
  standby: '#94A0B2',
  maintenance: '#EF4444',
};

const STATUS_TEXT: Record<FleetStatus, string> = {
  active: 'text-emerald-400',
  transit: 'text-sky-400',
  charging: 'text-amber-400',
  standby: 'text-[#94A0B2]',
  maintenance: 'text-red-400',
};

function MapCameraSync({ targetLat, targetLng }: { targetLat: number | null; targetLng: number | null }) {
  const map = useMap();
  useEffect(() => {
    if (!map || targetLat === null || targetLng === null) return;
    map.panTo({ lat: targetLat, lng: targetLng });
    const z = map.getZoom() ?? 6;
    if (z < 8) {
      map.setZoom(8);
    }
  }, [map, targetLat, targetLng]);
  return null;
}

interface LiveFleetMapProps {
  quotaExceeded: boolean;
  onNavigateMarketplace: (query?: string) => void;
  onNavigateAdminApi: () => void;
}

export function LiveFleetMap({
  quotaExceeded,
  onNavigateMarketplace,
  onNavigateAdminApi,
}: LiveFleetMapProps) {
  const { fleetUnits, apiConnectors, syncConnectorNow, simulateTelemetryPulse } = useApp();

  const [selectedId, setSelectedId] = useState<string | null>(fleetUnits[0]?.id ?? null);
  const [statusFilter, setStatusFilter] = useState<'all' | FleetStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'map' | 'gallery'>('map');
  const [listOpenMobile, setListOpenMobile] = useState(false);
  const [autoStream, setAutoStream] = useState(false);

  useEffect(() => {
    if (!autoStream) return;
    const timer = window.setInterval(() => {
      simulateTelemetryPulse();
    }, 2500);
    return () => window.clearInterval(timer);
  }, [autoStream, simulateTelemetryPulse]);

  const filteredUnits = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return fleetUnits.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.code.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q) ||
        u.region.toLowerCase().includes(q) ||
        u.siteName.toLowerCase().includes(q) ||
        u.currentMaterial.toLowerCase().includes(q)
      );
    });
  }, [fleetUnits, statusFilter, searchTerm]);

  const selectedUnit: FleetUnit | null = useMemo(
    () => fleetUnits.find((u) => u.id === selectedId) ?? null,
    [fleetUnits, selectedId],
  );

  const totals = useMemo(() => {
    const activeCount = fleetUnits.filter((u) => u.status === 'active').length;
    const totalKg = fleetUnits.reduce((acc, u) => acc + u.processedKgShift, 0);
    const totalPv = fleetUnits.reduce((acc, u) => acc + u.solarOutputKw, 0);
    const totalKwh = fleetUnits.reduce((acc, u) => acc + u.batteryLifepo4Kwh, 0);
    return { activeCount, totalKg, totalPv, totalKwh };
  }, [fleetUnits]);

  const hasLiveMaps = Boolean(MAPS_API_KEY && MAPS_API_KEY.length > 5 && !quotaExceeded);
  const telemetryConn = apiConnectors.find((c) => c.sourceType === 'telemetry') ?? apiConnectors[0];

  const handleRefreshTelemetry = () => {
    if (telemetryConn) {
      void syncConnectorNow(telemetryConn.id);
    } else {
      simulateTelemetryPulse();
    }
  };

  return (
    <section aria-label="Mapa live i galeria prac floty" className="flex flex-col flex-1 min-h-0">
      {/* Compact industrial toolbar + single-row KPI summary */}
      <div className="bg-[#0F1318] border-b border-[#252C37] px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
          <div>
            <span className="text-[#94A0B2]">Aktywne jednostki </span>
            <span className="font-mono font-semibold text-[#E6EBF1] tabular-nums">
              {totals.activeCount}/{fleetUnits.length}
            </span>
          </div>
          <span className="hidden sm:inline text-[#2E3746]" aria-hidden="true">|</span>
          <div>
            <span className="text-[#94A0B2]">Przerób zmiany </span>
            <span className="font-mono font-semibold text-[#E6EBF1] tabular-nums">
              {formatNumber(totals.totalKg)} kg
            </span>
          </div>
          <span className="hidden sm:inline text-[#2E3746]" aria-hidden="true">|</span>
          <div>
            <span className="text-[#94A0B2]">Generacja OZE </span>
            <span className="font-mono font-semibold text-amber-400 tabular-nums">
              {formatNumber(totals.totalPv, 1)} kW
            </span>
          </div>
          <span className="hidden md:inline text-[#2E3746]" aria-hidden="true">|</span>
          <div className="hidden md:block">
            <span className="text-[#94A0B2]">Rezerwa LiFePO4 </span>
            <span className="font-mono font-semibold text-emerald-400 tabular-nums">
              {formatNumber(totals.totalKwh, 0)} kWh
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center p-0.5 bg-[#161B23] border border-[#252C37] rounded-md">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'map'
                  ? 'bg-[#252D3A] text-[#E6EBF1]'
                  : 'text-[#94A0B2] hover:text-[#E6EBF1]'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              Mapa live
            </button>
            <button
              type="button"
              onClick={() => setViewMode('gallery')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'gallery'
                  ? 'bg-[#252D3A] text-[#E6EBF1]'
                  : 'text-[#94A0B2] hover:text-[#E6EBF1]'
              }`}
            >
              <Grid2X2 className="w-3.5 h-3.5" />
              Galeria prac
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAutoStream((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              autoStream
                ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/50'
                : 'bg-[#161B23] hover:bg-[#1F2631] text-[#E6EBF1] border-[#2B3442]'
            }`}
          >
            {autoStream ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 text-emerald-400" />}
            <span className="hidden sm:inline">{autoStream ? 'Pauza strumienia' : 'Strumień live'}</span>
          </button>

          <button
            type="button"
            onClick={handleRefreshTelemetry}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#E6EBF1] bg-[#161B23] hover:bg-[#1F2631] border border-[#2B3442] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#94A0B2]" />
            <span className="hidden sm:inline">Odśwież API</span>
          </button>

          <button
            type="button"
            onClick={() => setListOpenMobile((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#E6EBF1] bg-[#161B23] border border-[#2B3442] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Flota ({filteredUnits.length})
          </button>
        </div>
      </div>

      {/* Main workspace split: Left fleet rail + Center live map/gallery + Right inspector */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-[580px] lg:h-[calc(100vh-118px)] overflow-hidden">
        {/* Left filter & fleet list rail */}
        <div
          className={`${
            listOpenMobile ? 'flex' : 'hidden'
          } lg:flex w-full lg:w-[290px] xl:w-[310px] shrink-0 bg-[#10141A] border-b lg:border-b-0 lg:border-r border-[#252C37] flex-col max-h-[360px] lg:max-h-full`}
        >
          <div className="p-3.5 border-b border-[#252C37] space-y-2.5">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[#667387] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Szukaj jednostki, miasta..."
                aria-label="Szukaj jednostki mobilnej"
                className="w-full bg-[#0B0D10] border border-[#252C37] focus:border-emerald-500 rounded-md pl-8 pr-3 py-2 text-xs text-[#E6EBF1] placeholder:text-[#5B6779] transition-colors"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {(
                [
                  { key: 'all', label: 'Wszystkie' },
                  { key: 'active', label: 'Praca' },
                  { key: 'charging', label: 'OZE' },
                  { key: 'transit', label: 'Trasa' },
                  { key: 'standby', label: 'Gotowość' },
                ] as const
              ).map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setStatusFilter(f.key)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === f.key
                      ? 'bg-[#252D3A] text-[#E6EBF1]'
                      : 'text-[#8E9BAF] hover:text-[#E6EBF1] hover:bg-[#171C24]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#1D232D]">
            {filteredUnits.length === 0 ? (
              <div className="p-5 text-xs text-[#94A0B2]">
                Brak jednostek spełniających kryteria filtrowania.
              </div>
            ) : (
              filteredUnits.map((unit) => {
                const isSelected = unit.id === selectedId;
                return (
                  <button
                    key={unit.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(unit.id);
                      setListOpenMobile(false);
                    }}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#19202B]' : 'hover:bg-[#151A22]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#E6EBF1] tabular-nums">
                        {unit.code}
                      </span>
                      <span className={`font-medium ${STATUS_TEXT[unit.status]}`}>
                        {FLEET_STATUS_LABELS[unit.status]}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-[#CBD5E1] mt-1 truncate">
                      {unit.city} · {unit.siteName}
                    </div>
                    <div className="text-[11px] text-[#7D8A9C] mt-0.5 truncate">
                      {unit.currentMaterial}
                    </div>
                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="flex-1 h-1.5 bg-[#0B0D10] rounded-sm overflow-hidden">
                        <div
                          className="h-full transition-transform origin-left"
                          style={{
                            backgroundColor: STATUS_DOT_COLOR[unit.status],
                            transform: `scaleX(${Math.max(0.03, unit.shiftProgress / 100)})`,
                          }}
                        />
                      </div>
                      <span className="font-mono text-[11px] text-[#94A0B2] tabular-nums w-8 text-right">
                        {unit.shiftProgress}%
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#667387] font-mono tabular-nums">
                      <span>LiFePO4 {unit.batteryLifepo4Pct}%</span>
                      <span>PV {formatNumber(unit.solarOutputKw, 1)} kW</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-[#252C37] text-[11px] text-[#7D8A9C] flex items-center justify-between">
            <span>MTC Grupa · Rec Global Eco</span>
            <span className="font-mono">
              {telemetryConn?.mode === 'live' ? 'API Live' : 'Tryb Demo'}
            </span>
          </div>
        </div>

        {/* Center dominant viewport: Google Map OR Live Field Gallery */}
        <div className="flex-1 relative min-h-[420px] lg:min-h-0 bg-[#0B0D10]">
          {viewMode === 'map' ? (
            hasLiveMaps ? (
              <div className="w-full h-[460px] lg:h-full">
                <APIProvider
                  apiKey={MAPS_API_KEY!}
                  language="pl"
                  region="PL"
                  libraries={['marker']}
                >
                  <GoogleMap
                    mapId="DEMO_MAP_ID"
                    colorScheme="DARK"
                    defaultCenter={{ lat: 52.05, lng: 19.15 }}
                    defaultZoom={6}
                    gestureHandling="greedy"
                    mapTypeControl={false}
                    streetViewControl={false}
                    fullscreenControl={false}
                    zoomControl
                    internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                    className="w-full h-full"
                  >
                    <MapCameraSync
                      targetLat={selectedUnit ? selectedUnit.lat : null}
                      targetLng={selectedUnit ? selectedUnit.lng : null}
                    />
                    {filteredUnits.map((unit) => {
                      const isSelected = unit.id === selectedId;
                      const accent = STATUS_DOT_COLOR[unit.status];
                      return (
                        <AdvancedMarker
                          key={unit.id}
                          position={{ lat: unit.lat, lng: unit.lng }}
                          onClick={() => setSelectedId(unit.id)}
                          title={`${unit.code} — ${unit.city} (${FLEET_STATUS_LABELS[unit.status]})`}
                          zIndex={isSelected ? 30 : 10}
                        >
                          <div
                            className={`flex flex-col rounded-md border px-2.5 py-1.5 shadow-lg transition-transform duration-150 cursor-pointer select-none ${
                              isSelected
                                ? 'bg-[#18212E] scale-105'
                                : 'bg-[#11151B]/95 hover:bg-[#171D26]'
                            }`}
                            style={{ borderColor: isSelected ? accent : '#343E4D' }}
                          >
                            <div className="flex items-center gap-2 whitespace-nowrap">
                              <span
                                className="w-2 h-2 rounded-xs shrink-0"
                                style={{ backgroundColor: accent }}
                              />
                              <span className="font-mono text-[11px] font-semibold text-[#F1F5F9] tabular-nums">
                                {unit.code}
                              </span>
                              <span className="font-mono text-[10px] text-[#94A0B2] tabular-nums">
                                {unit.shiftProgress}%
                              </span>
                            </div>
                            <span className="text-[10px] text-[#CBD5E1] mt-0.5 whitespace-nowrap">
                              {unit.city}
                            </span>
                          </div>
                        </AdvancedMarker>
                      );
                    })}
                  </GoogleMap>
                </APIProvider>
              </div>
            ) : (
              <div className="w-full h-[460px] lg:h-full">
                <FleetSchematicFallback
                  units={filteredUnits}
                  selectedId={selectedId}
                  onSelect={(id) => setSelectedId(id)}
                  reason={
                    quotaExceeded
                      ? 'Wyświetlono schematyczną mapę operacyjną z powodu przekroczenia limitu zapytań Google Maps.'
                      : 'Wyświetlono schematyczną mapę operacyjną. Kliknij dowolną jednostkę, aby otworzyć inspektor prac i telemetrii EMS.'
                  }
                />
              </div>
            )
          ) : (
            <div className="h-full overflow-y-auto p-5 lg:p-6">
              <div className="max-w-5xl mx-auto">
                <div className="mb-5">
                  <h1 className="text-xl font-semibold text-[#E6EBF1]">
                    Galeria prac terenowych i prefabrykacji
                  </h1>
                  <p className="text-sm text-[#94A0B2] mt-1">
                    Zestawy Ford F-150 Lightning z przyczepami aluminiowymi OZE, magazynem LiFePO4 i systemem GAL Enegajzer.
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {filteredUnits.map((unit) => {
                    const isSelected = unit.id === selectedId;
                    return (
                      <button
                        key={unit.id}
                        type="button"
                        onClick={() => setSelectedId(unit.id)}
                        className={`text-left bg-[#12161C] border rounded-lg overflow-hidden transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer ${
                          isSelected ? 'border-emerald-500' : 'border-[#252C37] hover:border-[#3A4658]'
                        }`}
                      >
                        <div className="relative aspect-video bg-[#0B0D10]">
                          <SafeImage
                            src={unit.galleryUrls[0] || ''}
                            alt={unit.name}
                            className="w-full h-full object-cover"
                            fallbackLabel={unit.code}
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-3.5 flex items-end justify-between">
                            <span className="font-mono text-xs font-semibold text-white tabular-nums">
                              {unit.code} · {unit.city}
                            </span>
                            <span className={`text-xs font-medium ${STATUS_TEXT[unit.status]}`}>
                              {FLEET_STATUS_LABELS[unit.status]}
                            </span>
                          </div>
                        </div>
                        <div className="p-4 space-y-2">
                          <div className="text-sm font-semibold text-[#E6EBF1] truncate">{unit.name}</div>
                          <div className="text-xs text-[#94A0B2] truncate">{unit.workStage}</div>
                          <div className="flex items-center justify-between pt-2 border-t border-[#1F2631] text-xs font-mono tabular-nums text-[#94A0B2]">
                            <span>Postęp {unit.shiftProgress}%</span>
                            <span>{formatNumber(unit.processedKgShift)} kg</span>
                            <span>LiFePO4 {unit.batteryLifepo4Pct}%</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right contextual unit inspector */}
        {selectedUnit && (
          <UnitInspectorPanel
            key={selectedUnit.id}
            unit={selectedUnit}
            onClose={() => setSelectedId(null)}
            onNavigateMarketplace={onNavigateMarketplace}
            onNavigateAdminApi={onNavigateAdminApi}
          />
        )}
      </div>
    </section>
  );
}
