import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  MapPin,
  RefreshCw,
  Truck,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  FLEET_STATUS_LABELS,
  REPORT_STATUS_LABELS,
  REPORT_TYPE_LABELS,
  type FleetStatus,
  type FleetUnit,
  type WorkReportType,
} from '../../types';
import { formatNumber, formatTimeShort, formatTimestamp } from '../../utils/format';
import { SafeImage } from '../SafeImage';
import { LiveEmsSimulationPanel } from './LiveEmsSimulationPanel';

interface UnitInspectorPanelProps {
  unit: FleetUnit;
  onClose: () => void;
  onNavigateMarketplace: (query?: string) => void;
  onNavigateAdminApi: () => void;
}

type InspectorTab = 'live' | 'ems' | 'control' | 'api';

const STATUS_TEXT_CLASS: Record<FleetStatus, string> = {
  active: 'text-emerald-400',
  transit: 'text-sky-400',
  charging: 'text-amber-400',
  standby: 'text-[#94A0B2]',
  maintenance: 'text-red-400',
};

export function UnitInspectorPanel({
  unit,
  onClose,
  onNavigateMarketplace,
  onNavigateAdminApi,
}: UnitInspectorPanelProps) {
  const {
    effectiveRole,
    user,
    isRealAdmin,
    workReports,
    apiConnectors,
    submitWorkReport,
    reviewWorkReport,
    updateUnitShiftAndStatus,
    updateUnitTelemetrySnapshot,
    syncConnectorNow,
  } = useApp();

  const [tab, setTab] = useState<InspectorTab>('live');
  const [photoIdx, setPhotoIdx] = useState(0);
  const [reportType, setReportType] = useState<WorkReportType>(
    effectiveRole === 'admin' ? 'progress' : 'verification',
  );
  const [reportTitle, setReportTitle] = useState('');
  const [reportNotes, setReportNotes] = useState('');
  const [reportProgress, setReportProgress] = useState(unit.shiftProgress);
  const [reportKg, setReportKg] = useState(unit.processedKgShift);
  const [submitting, setSubmitting] = useState(false);

  // Admin quick control state
  const [adminStatus, setAdminStatus] = useState<FleetStatus>(unit.status);
  const [adminShift, setAdminShift] = useState(unit.shiftMode);
  const [adminProgress, setAdminProgress] = useState(unit.shiftProgress);
  const [adminStage, setAdminStage] = useState(unit.workStage);

  const unitReports = useMemo(
    () => workReports.filter((r) => r.unitId === unit.id || r.unitCode === unit.code),
    [workReports, unit.id, unit.code],
  );

  const gallery = unit.galleryUrls.length > 0 ? unit.galleryUrls : ['/src./assets/images/fleet_f150_mobile_unit_1796556514886.jpg'];
  const currentPhoto = gallery[photoIdx % gallery.length];
  const primaryConnector = apiConnectors[0];

  const handleSubmitReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!reportTitle.trim()) return;
    setSubmitting(true);
    try {
      await submitWorkReport({
        unitId: unit.id,
        unitCode: unit.code,
        reportType,
        title: reportTitle,
        notes: reportNotes,
        reportedProgress: reportProgress,
        processedKg: reportKg,
      });
      setReportTitle('');
      setReportNotes('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminControlSave = async (e: FormEvent) => {
    e.preventDefault();
    await updateUnitShiftAndStatus(unit.id, {
      status: adminStatus,
      shiftMode: adminShift,
      shiftProgress: adminProgress,
      workStage: adminStage,
    });
  };

  return (
    <aside
      aria-label={`Inspektor jednostki ${unit.code}`}
      className="w-full lg:w-[440px] xl:w-[470px] shrink-0 bg-[#12161C] border-t lg:border-t-0 lg:border-l border-[#252C37] flex flex-col max-h-[82vh] lg:max-h-full overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#252C37] flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-[#94A0B2]">
            <span className="font-mono font-semibold text-[#E6EBF1] tabular-nums">{unit.code}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-medium ${STATUS_TEXT_CLASS[unit.status]}`}>
              {FLEET_STATUS_LABELS[unit.status]}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{unit.city}</span>
          </div>
          <h2 className="text-lg font-semibold text-[#E6EBF1] mt-1 truncate">{unit.name}</h2>
          <p className="text-xs text-[#94A0B2] mt-0.5 flex items-center gap-1.5 truncate">
            <MapPin className="w-3.5 h-3.5 shrink-0 text-[#667387]" aria-hidden="true" />
            <span className="truncate">{unit.siteName}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Zamknij inspektor jednostki"
          className="p-2 text-[#94A0B2] hover:text-[#E6EBF1] hover:bg-[#1C222C] rounded-md transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Segmented tabs */}
      <div className="px-5 py-2.5 border-b border-[#252C37] bg-[#0F1318]">
        <div className="grid grid-cols-4 gap-1 p-1 bg-[#161B23] rounded-md">
          {(
            [
              { id: 'live', label: 'Galeria' },
              { id: 'ems', label: 'EMS / OZE' },
              { id: 'control', label: 'Kontrola' },
              { id: 'api', label: 'API' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-[#252D3A] text-[#E6EBF1]'
                  : 'text-[#94A0B2] hover:text-[#E6EBF1]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {tab === 'live' && (
          <>
            {/* Live feed / gallery stage */}
            <div className="space-y-2.5">
              <div className="relative aspect-video w-full rounded-md overflow-hidden bg-[#0B0D10] border border-[#252C37]">
                <SafeImage
                  src={currentPhoto}
                  alt={`${unit.name} — kadr ${photoIdx + 1}`}
                  className="w-full h-full object-cover"
                  fallbackLabel={unit.code}
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-3.5 flex items-end justify-between gap-2">
                  <div className="text-xs text-[#E6EBF1] min-w-0">
                    <div className="font-mono tabular-nums text-[11px] text-[#CBD5E1]">
                      Kadr {(photoIdx % gallery.length) + 1}/{gallery.length} · Aktualizacja {formatTimeShort(unit.lastTelemetryIso)}
                    </div>
                    <div className="truncate font-medium mt-0.5">{unit.workStage}</div>
                  </div>
                  {gallery.length > 1 && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPhotoIdx((p) => (p - 1 + gallery.length) % gallery.length)}
                        aria-label="Poprzednie zdjęcie"
                        className="p-1.5 bg-black/60 hover:bg-black/80 text-white rounded transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhotoIdx((p) => (p + 1) % gallery.length)}
                        aria-label="Następne zdjęcie"
                        className="p-1.5 bg-black/60 hover:bg-black/80 text-white rounded transition-colors cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {gallery.length > 1 && (
                <div className="grid grid-cols-3 gap-2">
                  {gallery.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() => setPhotoIdx(idx)}
                      className={`aspect-video rounded overflow-hidden border transition-opacity cursor-pointer ${
                        idx === photoIdx % gallery.length
                          ? 'border-emerald-500 opacity-100'
                          : 'border-[#252C37] opacity-65 hover:opacity-100'
                      }`}
                    >
                      <SafeImage src={url} alt={`Miniatura ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Progress block */}
            <div className="pt-3 border-t border-[#252C37] space-y-2.5">
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-[#94A0B2]">Postęp bieżącej zmiany</span>
                <span className="font-mono font-semibold text-[#E6EBF1] tabular-nums text-sm">
                  {unit.shiftProgress}%
                </span>
              </div>
              <div className="h-2 bg-[#1B222C] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-transform duration-300 origin-left"
                  style={{ transform: `scaleX(${Math.max(0.02, unit.shiftProgress / 100)})` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-[#94A0B2]">
                <span>{unit.shiftMode}</span>
                <span className="font-mono tabular-nums">
                  {formatNumber(unit.producedUnitsShift)} / {formatNumber(unit.targetUnitsShift)} jedn.
                </span>
              </div>
            </div>

            {/* Key tabular metrics */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-3 border-t border-[#252C37]">
              <div>
                <div className="text-xs text-[#94A0B2]">Przetworzony surowiec</div>
                <div className="font-mono text-base font-semibold text-[#E6EBF1] tabular-nums mt-0.5">
                  {formatNumber(unit.processedKgShift)} kg
                </div>
              </div>
              <div>
                <div className="text-xs text-[#94A0B2]">Magazyn LiFePO4</div>
                <div className="font-mono text-base font-semibold text-[#E6EBF1] tabular-nums mt-0.5">
                  {unit.batteryLifepo4Pct}% ({formatNumber(unit.batteryLifepo4Kwh, 1)} kWh)
                </div>
              </div>
              <div>
                <div className="text-xs text-[#94A0B2]">Akumulator F-150 EV</div>
                <div className="font-mono text-base font-semibold text-[#E6EBF1] tabular-nums mt-0.5">
                  {unit.batteryEvPct}%
                </div>
              </div>
              <div>
                <div className="text-xs text-[#94A0B2]">Bilans mocy EMS</div>
                <div
                  className={`font-mono text-base font-semibold tabular-nums mt-0.5 ${
                    unit.emsNetKw >= 0 ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {unit.emsNetKw >= 0 ? `+${formatNumber(unit.emsNetKw, 1)}` : formatNumber(unit.emsNetKw, 1)} kW
                </div>
              </div>
            </div>

            {/* Hardware & current material */}
            <div className="pt-3 border-t border-[#252C37] space-y-2.5 text-xs">
              <div className="flex items-start gap-2.5">
                <Truck className="w-4 h-4 text-[#667387] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-[#E6EBF1] font-medium">{unit.vehicleModel}</div>
                  <div className="text-[#94A0B2] mt-0.5 leading-relaxed">{unit.trailerSpec}</div>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 text-[#94A0B2]">
                <span>Operator zmiany</span>
                <span className="text-[#E6EBF1] font-medium">{unit.operatorName}</span>
              </div>
              <div className="flex items-center justify-between text-[#94A0B2]">
                <span>Województwo</span>
                <span className="text-[#E6EBF1]">{unit.region}</span>
              </div>
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#252C37]">
                <div className="min-w-0">
                  <div className="text-[#94A0B2]">Aktualnie produkowany materiał</div>
                  <div className="text-[#E6EBF1] font-medium truncate mt-0.5">{unit.currentMaterial}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateMarketplace(unit.currentMaterial.split(' ')[1] || '')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300 border border-[#2B3442] hover:border-emerald-500/50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Katalog
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}

        {tab === 'ems' && (
          <LiveEmsSimulationPanel
            unit={unit}
            canPersist={!user || isRealAdmin}
            onSaveSnapshot={updateUnitTelemetrySnapshot}
          />
        )}

        {tab === 'control' && (
          <>
            {effectiveRole === 'admin' && (
              <form onSubmit={handleAdminControlSave} className="space-y-3 pb-4 border-b border-[#252C37]">
                <h3 className="text-sm font-semibold text-[#E6EBF1]">Sterowanie operacyjne (Administrator)</h3>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs text-[#94A0B2] space-y-1">
                    <span>Status jednostki</span>
                    <select
                      value={adminStatus}
                      onChange={(e) => setAdminStatus(e.target.value as FleetStatus)}
                      className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-2.5 py-2 text-xs text-[#E6EBF1]"
                    >
                      {(Object.keys(FLEET_STATUS_LABELS) as FleetStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {FLEET_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs text-[#94A0B2] space-y-1">
                    <span>Postęp zmiany (%)</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={adminProgress}
                      onChange={(e) => setAdminProgress(Number(e.target.value))}
                      className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-2.5 py-2 text-xs font-mono text-[#E6EBF1] tabular-nums"
                    />
                  </label>
                </div>
                <label className="block text-xs text-[#94A0B2] space-y-1">
                  <span>Tryb zmiany</span>
                  <input
                    type="text"
                    value={adminShift}
                    onChange={(e) => setAdminShift(e.target.value)}
                    maxLength={60}
                    className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-2.5 py-2 text-xs text-[#E6EBF1]"
                  />
                </label>
                <label className="block text-xs text-[#94A0B2] space-y-1">
                  <span>Aktualny etap prac</span>
                  <input
                    type="text"
                    value={adminStage}
                    onChange={(e) => setAdminStage(e.target.value)}
                    maxLength={140}
                    className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-2.5 py-2 text-xs text-[#E6EBF1]"
                  />
                </label>
                <button
                  type="submit"
                  className="w-full py-2 px-4 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md transition-colors cursor-pointer"
                >
                  Zapisz parametry zmiany
                </button>
              </form>
            )}

            {/* Submit progress / verification report */}
            <form onSubmit={handleSubmitReport} className="space-y-3 pb-4 border-b border-[#252C37]">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-[#E6EBF1]">Zgłoś postęp lub weryfikację</h3>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs text-[#94A0B2] space-y-1">
                  <span>Typ zgłoszenia</span>
                  <select
                    value={reportType}
                    onChange={(e) => setReportType(e.target.value as WorkReportType)}
                    className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-2.5 py-2 text-xs text-[#E6EBF1]"
                  >
                    {(Object.keys(REPORT_TYPE_LABELS) as WorkReportType[]).map((t) => (
                      <option key={t} value={t}>
                        {REPORT_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs text-[#94A0B2] space-y-1">
                  <span>Zgłaszany postęp (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={reportProgress}
                    onChange={(e) => setReportProgress(Number(e.target.value))}
                    className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-2.5 py-2 text-xs font-mono text-[#E6EBF1] tabular-nums"
                  />
                </label>
              </div>
              <label className="block text-xs text-[#94A0B2] space-y-1">
                <span>Tytuł zgłoszenia</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={140}
                  placeholder="np. Kontrola wymiarowa partii płyt"
                  value={reportTitle}
                  onChange={(e) => setReportTitle(e.target.value)}
                  className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-2.5 py-2 text-xs text-[#E6EBF1] placeholder:text-[#556173]"
                />
              </label>
              <label className="block text-xs text-[#94A0B2] space-y-1">
                <span>Wolumen przetworzony (kg)</span>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={reportKg}
                  onChange={(e) => setReportKg(Number(e.target.value))}
                  className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-2.5 py-2 text-xs font-mono text-[#E6EBF1] tabular-nums"
                />
              </label>
              <label className="block text-xs text-[#94A0B2] space-y-1">
                <span>Notatka terenowa</span>
                <textarea
                  rows={2}
                  maxLength={1000}
                  placeholder="Uwagi jakościowe, stan surowca, zużycie energii..."
                  value={reportNotes}
                  onChange={(e) => setReportNotes(e.target.value)}
                  className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-2.5 py-2 text-xs text-[#E6EBF1] placeholder:text-[#556173]"
                />
              </label>
              <button
                type="submit"
                disabled={submitting || !reportTitle.trim()}
                className="w-full py-2 px-4 text-xs font-medium bg-[#1D2531] hover:bg-[#273242] disabled:opacity-50 text-[#E6EBF1] border border-[#343E4D] rounded-md transition-colors cursor-pointer"
              >
                {submitting ? 'Wysyłanie...' : 'Wyślij raport do weryfikacji'}
              </button>
            </form>

            {/* Report history */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#E6EBF1]">
                Dziennik weryfikacji ({unitReports.length})
              </h3>
              {unitReports.length === 0 ? (
                <p className="text-xs text-[#94A0B2]">Brak zgłoszeń dla tej jednostki.</p>
              ) : (
                <div className="divide-y divide-[#252C37]">
                  {unitReports.map((rep) => (
                    <div key={rep.id} className="py-3 first:pt-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#94A0B2]">
                          {REPORT_TYPE_LABELS[rep.reportType]} ·{' '}
                          <span
                            className={
                              rep.status === 'approved'
                                ? 'text-emerald-400'
                                : rep.status === 'rejected'
                                  ? 'text-red-400'
                                  : 'text-amber-400'
                            }
                          >
                            {REPORT_STATUS_LABELS[rep.status]}
                          </span>
                        </span>
                        <span className="font-mono tabular-nums text-[#667387]">
                          {formatTimestamp(rep.createdAt, rep.createdAtIso)}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-[#E6EBF1]">{rep.title}</div>
                      {rep.notes && <p className="text-xs text-[#94A0B2] leading-relaxed">{rep.notes}</p>}
                      <div className="flex items-center justify-between text-[11px] text-[#7D8A9C]">
                        <span>{rep.authorName}</span>
                        <span className="font-mono tabular-nums">
                          {rep.reportedProgress}% · {formatNumber(rep.processedKg)} kg
                        </span>
                      </div>
                      {effectiveRole === 'admin' && rep.status === 'pending' && (
                        <div className="flex items-center gap-2 pt-1.5">
                          <button
                            type="button"
                            onClick={() => void reviewWorkReport(rep.id, 'approved', true)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded transition-colors cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Zatwierdź
                          </button>
                          <button
                            type="button"
                            onClick={() => void reviewWorkReport(rep.id, 'rejected', false)}
                            className="px-2.5 py-1 text-xs font-medium bg-[#1B222C] hover:bg-red-950/60 text-red-300 border border-[#343E4D] rounded transition-colors cursor-pointer"
                          >
                            Odrzuć
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'api' && (
          <div className="space-y-4 text-xs">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[#E6EBF1]">Źródło telemetrii i GPS</h3>
              <p className="text-[#94A0B2] leading-relaxed">
                Pozycja, bilans EMS i postęp zmian mogą być zasilane zewnętrznym API (REST JSON) lub pracować w trybie Demo/Mock przed podłączeniem produkcyjnej bramki telemetrycznej.
              </p>
            </div>
            <div className="divide-y divide-[#252C37] border-y border-[#252C37]">
              <div className="flex justify-between py-2.5">
                <span className="text-[#94A0B2]">Współrzędne GPS</span>
                <span className="font-mono text-[#E6EBF1] tabular-nums">
                  {unit.lat.toFixed(4)}°N, {unit.lng.toFixed(4)}°E
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-[#94A0B2]">Ostatni odczyt</span>
                <span className="font-mono text-[#E6EBF1] tabular-nums">
                  {formatTimestamp(unit.lastTelemetryIso)}
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-[#94A0B2]">Tryb źródła</span>
                <span className="text-amber-400 font-medium">
                  {primaryConnector?.mode === 'live' ? 'Zewnętrzne Live API' : 'Symulator Demo / Mock'}
                </span>
              </div>
              <div className="flex justify-between py-2.5 gap-3">
                <span className="text-[#94A0B2] shrink-0">Endpoint</span>
                <span className="font-mono text-[#CBD5E1] truncate">
                  {primaryConnector?.endpointUrl || 'Brak konfiguracji'}
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {primaryConnector && (
                <button
                  type="button"
                  onClick={() => void syncConnectorNow(primaryConnector.id)}
                  className="inline-flex items-center justify-center gap-2 py-2 px-4 font-medium bg-[#1D2531] hover:bg-[#273242] text-[#E6EBF1] border border-[#343E4D] rounded-md transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Synchronizuj telemetrię teraz
                </button>
              )}
              {effectiveRole === 'admin' && (
                <button
                  type="button"
                  onClick={onNavigateAdminApi}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-4 font-medium text-emerald-400 hover:text-emerald-300 border border-[#2B3442] rounded-md transition-colors cursor-pointer"
                >
                  Konfiguruj połączenia API
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
