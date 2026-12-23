import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { IMG_ECO_BOARD, IMG_FLEET_UNIT, IMG_TRAILER_EMS } from '../../data/seedData';
import {
  FLEET_STATUS_LABELS,
  type FleetStatus,
  type FleetUnit,
  type FleetVisibility,
} from '../../types';

interface FleetUnitFormModalProps {
  initial?: FleetUnit | null;
  onClose: () => void;
  onSave: (data: Omit<FleetUnit, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
}

export function FleetUnitFormModal({ initial, onClose, onSave }: FleetUnitFormModalProps) {
  const [code, setCode] = useState(initial?.code || 'RGE-07');
  const [name, setName] = useState(initial?.name || '');
  const [vehicleModel, setVehicleModel] = useState(initial?.vehicleModel || 'Ford F-150 Lightning ER (131 kWh)');
  const [trailerSpec, setTrailerSpec] = useState(
    initial?.trailerSpec || 'Przyczepa aluminiowa 2-osiowa · PV 6,4 kWp · LiFePO4 92 kWh · GAL Enegajzer M2',
  );
  const [status, setStatus] = useState<FleetStatus>(initial?.status || 'active');
  const [visibility, setVisibility] = useState<FleetVisibility>(initial?.visibility || 'public');
  const [city, setCity] = useState(initial?.city || 'Łódź');
  const [region, setRegion] = useState(initial?.region || 'Łódzkie');
  const [siteName, setSiteName] = useState(initial?.siteName || '');
  const [lat, setLat] = useState(initial?.lat ?? 51.7592);
  const [lng, setLng] = useState(initial?.lng ?? 19.456);
  const [shiftMode, setShiftMode] = useState(initial?.shiftMode || 'Zmiana 8h (06:00–14:00)');
  const [shiftProgress, setShiftProgress] = useState(initial?.shiftProgress ?? 25);
  const [workStage, setWorkStage] = useState(initial?.workStage || 'Prasowanie płyt kompozytowych');
  const [operatorName, setOperatorName] = useState(initial?.operatorName || '');
  const [batteryEvPct, setBatteryEvPct] = useState(initial?.batteryEvPct ?? 85);
  const [batteryLifepo4Pct, setBatteryLifepo4Pct] = useState(initial?.batteryLifepo4Pct ?? 80);
  const [batteryLifepo4Kwh, setBatteryLifepo4Kwh] = useState(initial?.batteryLifepo4Kwh ?? 73.6);
  const [solarOutputKw, setSolarOutputKw] = useState(initial?.solarOutputKw ?? 4.8);
  const [galLoadKw, setGalLoadKw] = useState(initial?.galLoadKw ?? 9.5);
  const [processedKgShift, setProcessedKgShift] = useState(initial?.processedKgShift ?? 620);
  const [producedUnitsShift, setProducedUnitsShift] = useState(initial?.producedUnitsShift ?? 32);
  const [targetUnitsShift, setTargetUnitsShift] = useState(initial?.targetUnitsShift ?? 120);
  const [currentMaterial, setCurrentMaterial] = useState(initial?.currentMaterial || 'Płyta RGE-OSB Pro 18 mm');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(
        {
          code,
          name,
          vehicleModel,
          trailerSpec,
          status,
          visibility,
          assignedClientId: initial?.assignedClientId || '',
          city,
          region,
          siteName,
          lat: Number(lat),
          lng: Number(lng),
          shiftMode,
          shiftProgress: Number(shiftProgress),
          workStage,
          operatorName,
          batteryEvPct: Number(batteryEvPct),
          batteryLifepo4Pct: Number(batteryLifepo4Pct),
          batteryLifepo4Kwh: Number(batteryLifepo4Kwh),
          solarOutputKw: Number(solarOutputKw),
          galLoadKw: Number(galLoadKw),
          emsNetKw: Number((Number(solarOutputKw) - Number(galLoadKw)).toFixed(1)),
          processedKgShift: Number(processedKgShift),
          producedUnitsShift: Number(producedUnitsShift),
          targetUnitsShift: Number(targetUnitsShift),
          currentMaterial,
          galleryUrls: initial?.galleryUrls?.length
            ? initial.galleryUrls
            : [IMG_FLEET_UNIT, IMG_TRAILER_EMS, IMG_ECO_BOARD],
          lastTelemetryIso: new Date().toISOString(),
        },
        initial?.id,
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={initial ? `Edytuj jednostkę ${initial.code}` : 'Dodaj jednostkę mobilną'}
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#12161C] border border-[#2A3341] rounded-lg max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#252C37] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#E6EBF1]">
            {initial ? `Edytuj jednostkę · ${initial.code}` : 'Nowa jednostka mobilna Rec Global Eco'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij okno"
            className="p-1.5 text-[#94A0B2] hover:text-[#E6EBF1] rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-4 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 text-[#94A0B2]">
              <span>Kod jednostki *</span>
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="sm:col-span-2 space-y-1 text-[#94A0B2]">
              <span>Nazwa operacyjna *</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="np. Jednostka Mobilna Łódź Centralna"
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-[#94A0B2]">
              <span>Pojazd bazowy EV</span>
              <input
                required
                value={vehicleModel}
                onChange={(e) => setVehicleModel(e.target.value)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Operator zmiany *</span>
              <input
                required
                value={operatorName}
                onChange={(e) => setOperatorName(e.target.value)}
                placeholder="Jan Kowalski"
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
              />
            </label>
          </div>

          <label className="space-y-1 block text-[#94A0B2]">
            <span>Specyfikacja przyczepy (OZE / LiFePO4 / GAL)</span>
            <input
              required
              value={trailerSpec}
              onChange={(e) => setTrailerSpec(e.target.value)}
              className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
            />
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#252C37]">
            <label className="space-y-1 text-[#94A0B2]">
              <span>Miasto *</span>
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Region *</span>
              <input
                required
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Szer. (lat)</span>
              <input
                type="number"
                step="0.0001"
                required
                value={lat}
                onChange={(e) => setLat(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Dł. (lng)</span>
              <input
                type="number"
                step="0.0001"
                required
                value={lng}
                onChange={(e) => setLng(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
          </div>

          <label className="space-y-1 block text-[#94A0B2]">
            <span>Lokalizacja / plac budowy *</span>
            <input
              required
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              placeholder="np. Strefa Przemysłowa — Sektor A2"
              className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
            />
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-[#252C37]">
            <label className="space-y-1 text-[#94A0B2]">
              <span>Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as FleetStatus)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 text-[#E6EBF1]"
              >
                {(Object.keys(FLEET_STATUS_LABELS) as FleetStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {FLEET_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Widoczność na mapie</span>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as FleetVisibility)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 text-[#E6EBF1]"
              >
                <option value="public">Publiczna (wszyscy)</option>
                <option value="client">Zalogowani klienci</option>
                <option value="internal">Wewnętrzna (Admin)</option>
              </select>
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Postęp zmiany (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                value={shiftProgress}
                onChange={(e) => setShiftProgress(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-[#94A0B2]">
              <span>Tryb zmiany</span>
              <input
                value={shiftMode}
                onChange={(e) => setShiftMode(e.target.value)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Aktualny materiał</span>
              <input
                value={currentMaterial}
                onChange={(e) => setCurrentMaterial(e.target.value)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
              />
            </label>
          </div>

          <label className="space-y-1 block text-[#94A0B2]">
            <span>Etap prac terenowych</span>
            <input
              required
              value={workStage}
              onChange={(e) => setWorkStage(e.target.value)}
              className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
            />
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#252C37]">
            <label className="space-y-1 text-[#94A0B2]">
              <span>EV bateria (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                value={batteryEvPct}
                onChange={(e) => setBatteryEvPct(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>LiFePO4 (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                value={batteryLifepo4Pct}
                onChange={(e) => setBatteryLifepo4Pct(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>LiFePO4 (kWh)</span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={batteryLifepo4Kwh}
                onChange={(e) => setBatteryLifepo4Kwh(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>PV OZE (kW)</span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={solarOutputKw}
                onChange={(e) => setSolarOutputKw(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>GAL load (kW)</span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={galLoadKw}
                onChange={(e) => setGalLoadKw(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Przerób (kg)</span>
              <input
                type="number"
                min="0"
                value={processedKgShift}
                onChange={(e) => setProcessedKgShift(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Wyprodukowano</span>
              <input
                type="number"
                min="0"
                value={producedUnitsShift}
                onChange={(e) => setProducedUnitsShift(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Cel zmiany</span>
              <input
                type="number"
                min="1"
                value={targetUnitsShift}
                onChange={(e) => setTargetUnitsShift(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-[#252C37]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium bg-[#181D25] text-[#CBD5E1] border border-[#2B3442] rounded-md cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-md cursor-pointer"
            >
              {saving ? 'Zapisywanie...' : initial ? 'Zapisz zmiany' : 'Dodaj jednostkę'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
