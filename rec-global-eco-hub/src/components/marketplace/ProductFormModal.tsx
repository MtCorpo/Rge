import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  IMG_ECO_BOARD,
  IMG_MODULAR_PANEL,
  IMG_MOUNTING_KIT,
  IMG_PREFAB_PAVER,
} from '../../data/seedData';
import {
  CATEGORY_LABELS,
  type Product,
  type ProductCategory,
  type ProductUnit,
} from '../../types';

interface ProductFormModalProps {
  initial?: Product | null;
  onClose: () => void;
  onSave: (data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
}

const IMAGE_PRESETS = [
  { label: 'Płyty kompozytowe (G-K / OSB)', url: IMG_ECO_BOARD },
  { label: 'Kostka brukowa Eko', url: IMG_PREFAB_PAVER },
  { label: 'Panel modułowy / prefabrykat', url: IMG_MODULAR_PANEL },
  { label: 'Zestaw montażowy / akcesoria', url: IMG_MOUNTING_KIT },
];

const UNITS: ProductUnit[] = ['szt.', 'm²', 'paleta', 'kpl.', 'm³'];

export function ProductFormModal({ initial, onClose, onSave }: ProductFormModalProps) {
  const [sku, setSku] = useState(initial?.sku || 'RGE-NEW-01');
  const [name, setName] = useState(initial?.name || '');
  const [category, setCategory] = useState<ProductCategory>(initial?.category || 'plyty-budowlane');
  const [equivalentOf, setEquivalentOf] = useState(initial?.equivalentOf || 'Płyta G-K / OSB');
  const [summary, setSummary] = useState(initial?.summary || '');
  const [priceNetPln, setPriceNetPln] = useState(initial?.priceNetPln ?? 65);
  const [unit, setUnit] = useState<ProductUnit>(initial?.unit || 'szt.');
  const [unitsPerPallet, setUnitsPerPallet] = useState(initial?.unitsPerPallet ?? 40);
  const [areaPerUnitM2, setAreaPerUnitM2] = useState(initial?.areaPerUnitM2 ?? 3.0);
  const [weightKg, setWeightKg] = useState(initial?.weightKg ?? 26);
  const [stockQty, setStockQty] = useState(initial?.stockQty ?? 200);
  const [minOrderB2B, setMinOrderB2B] = useState(initial?.minOrderB2B ?? 40);
  const [b2bDiscountPct, setB2bDiscountPct] = useState(initial?.b2bDiscountPct ?? 12);
  const [dimensions, setDimensions] = useState(initial?.dimensions || '1200 × 2500 × 15 mm');
  const [fireClass, setFireClass] = useState(initial?.fireClass || 'A2-s1,d0');
  const [recycledContentPct, setRecycledContentPct] = useState(initial?.recycledContentPct ?? 88);
  const [co2SavedKgPerUnit, setCo2SavedKgPerUnit] = useState(initial?.co2SavedKgPerUnit ?? 14.5);
  const [dppCode, setDppCode] = useState(initial?.dppCode || `DPP-RGE-2026-${Math.floor(1000 + Math.random() * 8999)}`);
  const [dppBatch, setDppBatch] = useState(initial?.dppBatch || 'MTC-2026-01');
  const [dppCert, setDppCert] = useState(initial?.dppCert || 'CE EN 13986 · ISO 14025');
  const [dppOriginUnit, setDppOriginUnit] = useState(initial?.dppOriginUnit || 'RGE-01 (Warszawa)');
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl || IMG_ECO_BOARD);
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(
        {
          sku,
          name,
          category,
          equivalentOf,
          summary,
          priceNetPln: Number(priceNetPln),
          unit,
          unitsPerPallet: Number(unitsPerPallet),
          areaPerUnitM2: Number(areaPerUnitM2),
          weightKg: Number(weightKg),
          stockQty: Number(stockQty),
          minOrderB2B: Number(minOrderB2B),
          b2bDiscountPct: Number(b2bDiscountPct),
          dimensions,
          fireClass,
          recycledContentPct: Number(recycledContentPct),
          co2SavedKgPerUnit: Number(co2SavedKgPerUnit),
          dppCode,
          dppBatch,
          dppCert,
          dppOriginUnit,
          imageUrl,
          isActive,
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
      aria-label={initial ? 'Edycja produktu' : 'Dodaj produkt do Marketplace'}
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#12161C] border border-[#2A3341] rounded-lg max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#252C37] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#E6EBF1]">
            {initial ? `Edytuj produkt · ${initial.sku}` : 'Nowy produkt w Marketplace'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij formularz"
            className="p-1.5 text-[#94A0B2] hover:text-[#E6EBF1] rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-4 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 text-[#94A0B2]">
              <span>SKU (A-Z, 0-9, -) *</span>
              <input
                required
                value={sku}
                onChange={(e) => setSku(e.target.value.toUpperCase())}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="sm:col-span-2 space-y-1 text-[#94A0B2]">
              <span>Nazwa produktu *</span>
              <input
                required
                minLength={2}
                maxLength={140}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="np. Płyta Kompozytowa RGE-Pro 18 mm"
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-[#94A0B2]">
              <span>Kategoria</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
              >
                {(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Odpowiednik tradycyjny</span>
              <input
                value={equivalentOf}
                onChange={(e) => setEquivalentOf(e.target.value)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
              />
            </label>
          </div>

          <label className="space-y-1 block text-[#94A0B2]">
            <span>Opis techniczny</span>
            <textarea
              rows={2}
              maxLength={600}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
            />
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#252C37]">
            <label className="space-y-1 text-[#94A0B2]">
              <span>Cena netto (zł)</span>
              <input
                type="number"
                step="0.1"
                min="0"
                required
                value={priceNetPln}
                onChange={(e) => setPriceNetPln(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Jednostka</span>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as ProductUnit)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 text-[#E6EBF1]"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Stan magazynowy</span>
              <input
                type="number"
                min="0"
                required
                value={stockQty}
                onChange={(e) => setStockQty(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Szt. / paleta</span>
              <input
                type="number"
                min="1"
                required
                value={unitsPerPallet}
                onChange={(e) => setUnitsPerPallet(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Próg B2B ({unit})</span>
              <input
                type="number"
                min="1"
                value={minOrderB2B}
                onChange={(e) => setMinOrderB2B(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Rabat B2B (%)</span>
              <input
                type="number"
                min="0"
                max="60"
                value={b2bDiscountPct}
                onChange={(e) => setB2bDiscountPct(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Krycie m² / jedn.</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={areaPerUnitM2}
                onChange={(e) => setAreaPerUnitM2(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Waga (kg)</span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#252C37]">
            <label className="space-y-1 text-[#94A0B2]">
              <span>Wymiary</span>
              <input
                value={dimensions}
                onChange={(e) => setDimensions(e.target.value)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Klasa ogniowa</span>
              <input
                value={fireClass}
                onChange={(e) => setFireClass(e.target.value)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Kod paszportu DPP</span>
              <input
                value={dppCode}
                onChange={(e) => setDppCode(e.target.value)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Partia produkcyjna</span>
              <input
                value={dppBatch}
                onChange={(e) => setDppBatch(e.target.value)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Udział recyklingu (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                value={recycledContentPct}
                onChange={(e) => setRecycledContentPct(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Uniknięte CO₂ (kg / jedn.)</span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={co2SavedKgPerUnit}
                onChange={(e) => setCo2SavedKgPerUnit(Number(e.target.value))}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Jednostka źródłowa</span>
              <input
                value={dppOriginUnit}
                onChange={(e) => setDppOriginUnit(e.target.value)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 text-[#94A0B2]">
              <span>Certyfikaty / normy</span>
              <input
                value={dppCert}
                onChange={(e) => setDppCert(e.target.value)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center pt-2 border-t border-[#252C37]">
            <label className="space-y-1 text-[#94A0B2]">
              <span>Zdjęcie produktu</span>
              <select
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
              >
                {IMAGE_PRESETS.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="inline-flex items-center gap-2 text-[#E6EBF1] pt-4 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 accent-emerald-500"
              />
              <span>Widoczny dla klientów w Marketplace</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#252C37]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium bg-[#181D25] hover:bg-[#222935] text-[#CBD5E1] border border-[#2B3442] rounded-md cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-md cursor-pointer"
            >
              {saving ? 'Zapisywanie...' : initial ? 'Zapisz zmiany' : 'Dodaj produkt'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
