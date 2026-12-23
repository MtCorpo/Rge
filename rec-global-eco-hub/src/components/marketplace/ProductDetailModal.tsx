import { useEffect, useMemo, useState } from 'react';
import { Calculator, FileCheck2, Minus, Plus, ShoppingCart, X } from 'lucide-react';
import { CATEGORY_LABELS, type CustomerType, type Product } from '../../types';
import { formatNumber, formatPln } from '../../utils/format';
import { SafeImage } from '../SafeImage';
import { DppPassportView } from './DppPassportView';

interface ProductDetailModalProps {
  product: Product;
  initialTab?: 'order' | 'dpp';
  onClose: () => void;
  onAddToCart: (productId: string, qty: number) => void;
  onOpenCart: () => void;
}

export function ProductDetailModal({
  product,
  initialTab = 'order',
  onClose,
  onAddToCart,
  onOpenCart,
}: ProductDetailModalProps) {
  const [activeTab, setActiveTab] = useState<'order' | 'dpp'>(initialTab);
  const [customerMode, setCustomerMode] = useState<CustomerType>('b2b');
  const [qty, setQty] = useState<number>(Math.min(product.stockQty || 1, product.minOrderB2B));
  const [targetAreaM2, setTargetAreaM2] = useState<string>(
    product.areaPerUnitM2 > 0 ? String(Math.round(product.areaPerUnitM2 * product.minOrderB2B)) : '',
  );

  useEffect(() => {
    setActiveTab(initialTab);
  }, [product.id, initialTab]);

  const calc = useMemo(() => {
    const safeQty = Math.max(1, Math.round(qty));
    const subtotalNet = safeQty * product.priceNetPln;
    const qualifiesB2B = customerMode === 'b2b' && safeQty >= product.minOrderB2B;
    const discountPln = qualifiesB2B ? subtotalNet * (product.b2bDiscountPct / 100) : 0;
    const netAfterDiscount = subtotalNet - discountPln;
    const vatPln = netAfterDiscount * 0.23;
    const totalGross = netAfterDiscount + vatPln;
    const pallets = Math.ceil(safeQty / Math.max(1, product.unitsPerPallet));
    const totalWeightKg = safeQty * product.weightKg;
    const totalAreaM2 = safeQty * product.areaPerUnitM2;
    const totalCo2Kg = safeQty * product.co2SavedKgPerUnit;
    return {
      safeQty,
      subtotalNet,
      qualifiesB2B,
      discountPln,
      netAfterDiscount,
      vatPln,
      totalGross,
      pallets,
      totalWeightKg,
      totalAreaM2,
      totalCo2Kg,
    };
  }, [qty, customerMode, product]);

  const handleAreaCalc = (raw: string) => {
    setTargetAreaM2(raw);
    const val = Number(raw.replace(',', '.'));
    if (product.areaPerUnitM2 > 0 && Number.isFinite(val) && val > 0) {
      setQty(Math.ceil((val * 1.05) / product.areaPerUnitM2)); // +5% zapasu technologicznego
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#12161C] border border-[#2A3341] rounded-lg max-w-5xl w-full max-h-[92vh] overflow-hidden flex flex-col">
        {/* Top bar */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#252C37] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-[#94A0B2] truncate">
            <span>{CATEGORY_LABELS[product.category]}</span>
            <span aria-hidden="true">/</span>
            <span className="font-mono text-[#E6EBF1] tabular-nums">{product.sku}</span>
            <span aria-hidden="true">/</span>
            <span className="font-mono text-emerald-400 tabular-nums">{product.dppCode}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij kartę produktu"
            className="p-1.5 text-[#94A0B2] hover:text-[#E6EBF1] hover:bg-[#1C222C] rounded-md transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2-column PDP split */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left media + sustainability breakdown */}
          <div className="lg:col-span-5 bg-[#0E1217] p-5 sm:p-6 border-b lg:border-b-0 lg:border-r border-[#252C37] flex flex-col gap-5">
            <div className="aspect-[4/3] w-full rounded-md overflow-hidden border border-[#252C37] bg-[#0B0D10]">
              <SafeImage
                src={product.imageUrl}
                alt={product.name}
                fallbackLabel={product.sku}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#94A0B2]">Udział surowców z recyklingu</span>
                <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                  {product.recycledContentPct}%
                </span>
              </div>
              <div className="h-2 bg-[#1A202A] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-emerald-500"
                  style={{ width: `${product.recycledContentPct}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <div className="text-[#7D8A9C]">Redukcja CO₂ / {product.unit}</div>
                  <div className="font-mono text-sm font-semibold text-[#E6EBF1] tabular-nums mt-0.5">
                    -{formatNumber(product.co2SavedKgPerUnit, 1)} kg CO₂e
                  </div>
                </div>
                <div>
                  <div className="text-[#7D8A9C]">Jednostka źródłowa</div>
                  <div className="text-sm font-medium text-[#E6EBF1] mt-0.5 truncate">
                    {product.dppOriginUnit}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-auto pt-4 border-t border-[#202631] text-xs text-[#94A0B2] space-y-1.5">
              <div className="flex justify-between">
                <span>Partia produkcyjna</span>
                <span className="font-mono text-[#E6EBF1]">{product.dppBatch}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="shrink-0">Normy / certyfikaty</span>
                <span className="text-[#CBD5E1] text-right">{product.dppCert}</span>
              </div>
            </div>
          </div>

          {/* Right contiguous purchase & DPP module */}
          <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col gap-5">
            <div>
              <h2 id="pdp-title" className="text-xl sm:text-2xl font-semibold text-[#E6EBF1] leading-tight">
                {product.name}
              </h2>
              <p className="text-xs text-[#94A0B2] mt-1.5">
                Bezpośredni odpowiednik: <span className="text-[#E6EBF1]">{product.equivalentOf}</span>
              </p>
              <p className="text-sm text-[#CBD5E1] leading-relaxed mt-3">{product.summary}</p>
            </div>

            {/* Mode tabs: Calculator & Purchase vs DPP Technical Card */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#0B0D10] border border-[#252C37] rounded-md">
              <button
                type="button"
                onClick={() => setActiveTab('order')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded transition-colors cursor-pointer ${
                  activeTab === 'order'
                    ? 'bg-[#222A36] text-[#E6EBF1]'
                    : 'text-[#94A0B2] hover:text-[#E6EBF1]'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
                Kalkulator i zamówienie
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('dpp')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded transition-colors cursor-pointer ${
                  activeTab === 'dpp'
                    ? 'bg-[#222A36] text-[#E6EBF1]'
                    : 'text-[#94A0B2] hover:text-[#E6EBF1]'
                }`}
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                Karta techniczna (DPP)
              </button>
            </div>

            {activeTab === 'order' ? (
              <div className="space-y-4">
                {/* Customer type toggle */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-2xl font-semibold text-[#E6EBF1] tabular-nums">
                      {formatPln(product.priceNetPln)}
                      <span className="text-xs font-sans font-normal text-[#94A0B2] ml-1.5">
                        netto / {product.unit}
                      </span>
                    </div>
                    <div className="text-xs text-[#7D8A9C] font-mono tabular-nums mt-0.5">
                      {formatPln(product.priceNetPln * 1.23)} brutto · Na stanie: {formatNumber(product.stockQty)} {product.unit}
                    </div>
                  </div>
                  <div className="flex items-center p-0.5 bg-[#0B0D10] border border-[#252C37] rounded-md text-xs">
                    <button
                      type="button"
                      onClick={() => setCustomerMode('b2b')}
                      className={`px-3 py-1.5 rounded font-medium cursor-pointer ${
                        customerMode === 'b2b' ? 'bg-emerald-600 text-white' : 'text-[#94A0B2]'
                      }`}
                    >
                      B2B (-{product.b2bDiscountPct}%)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomerMode('client')}
                      className={`px-3 py-1.5 rounded font-medium cursor-pointer ${
                        customerMode === 'client' ? 'bg-[#252D3A] text-white' : 'text-[#94A0B2]'
                      }`}
                    >
                      Indywidualny
                    </button>
                  </div>
                </div>

                {/* Volume calculator inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#252C37]">
                  <div className="space-y-1.5">
                    <span className="text-xs text-[#94A0B2]">Ilość ({product.unit})</span>
                    <div className="flex items-center">
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        aria-label="Zmniejsz ilość"
                        className="px-3 py-2 bg-[#181D25] hover:bg-[#222935] border border-[#2B3442] rounded-l-md text-[#E6EBF1] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={Math.max(1, product.stockQty)}
                        value={qty}
                        onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full text-center bg-[#0B0D10] border-y border-[#2B3442] py-1.5 text-sm font-mono text-[#E6EBF1] tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => setQty((q) => q + 1)}
                        aria-label="Zwiększ ilość"
                        className="px-3 py-2 bg-[#181D25] hover:bg-[#222935] border border-[#2B3442] rounded-r-md text-[#E6EBF1] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] pt-0.5">
                      <button
                        type="button"
                        onClick={() => setQty(product.unitsPerPallet)}
                        className="text-emerald-400 hover:underline cursor-pointer"
                      >
                        1 paleta ({product.unitsPerPallet} {product.unit})
                      </button>
                      <span className="text-[#4B5668]">·</span>
                      <button
                        type="button"
                        onClick={() => setQty(product.minOrderB2B)}
                        className="text-[#94A0B2] hover:text-[#E6EBF1] hover:underline cursor-pointer"
                      >
                        Próg B2B ({product.minOrderB2B})
                      </button>
                    </div>
                  </div>

                  {product.areaPerUnitM2 > 0 && (
                    <label className="space-y-1.5 block">
                      <span className="text-xs text-[#94A0B2]">
                        Przelicz z powierzchni (m², +5% zapasu)
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        placeholder="np. 120"
                        value={targetAreaM2}
                        onChange={(e) => handleAreaCalc(e.target.value)}
                        className="w-full bg-[#0B0D10] border border-[#2B3442] focus:border-emerald-500 rounded-md px-3 py-2 text-sm font-mono text-[#E6EBF1] tabular-nums"
                      />
                      <div className="text-[11px] text-[#7D8A9C] font-mono tabular-nums">
                        1 {product.unit} = {formatNumber(product.areaPerUnitM2, 2)} m² · Razem{' '}
                        {formatNumber(calc.totalAreaM2, 1)} m²
                      </div>
                    </label>
                  )}
                </div>

                {/* Calculation breakdown */}
                <div className="bg-[#0E1217] border border-[#252C37] rounded-md p-4 space-y-2 text-xs">
                  <div className="flex justify-between text-[#94A0B2]">
                    <span>Wartość netto ({calc.safeQty} {product.unit})</span>
                    <span className="font-mono text-[#E6EBF1] tabular-nums">{formatPln(calc.subtotalNet)}</span>
                  </div>
                  {customerMode === 'b2b' && (
                    <div className="flex justify-between text-[#94A0B2]">
                      <span>
                        Rabat B2B ({product.b2bDiscountPct}% od {product.minOrderB2B} {product.unit})
                      </span>
                      <span
                        className={`font-mono tabular-nums ${
                          calc.qualifiesB2B ? 'text-emerald-400' : 'text-[#667387]'
                        }`}
                      >
                        {calc.qualifiesB2B
                          ? `-${formatPln(calc.discountPln)}`
                          : `Dodaj ${product.minOrderB2B - calc.safeQty} ${product.unit}`}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#94A0B2]">
                    <span>VAT 23%</span>
                    <span className="font-mono text-[#E6EBF1] tabular-nums">{formatPln(calc.vatPln)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#252C37] text-sm font-semibold text-[#E6EBF1]">
                    <span>Razem brutto</span>
                    <span className="font-mono tabular-nums">{formatPln(calc.totalGross)}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-[#7D8A9C] font-mono tabular-nums">
                    <span>{calc.pallets} pal. · {formatNumber(calc.totalWeightKg, 0)} kg</span>
                    <span className="text-emerald-400">Oszczędność CO₂: {formatNumber(calc.totalCo2Kg, 1)} kg</span>
                  </div>
                </div>

                {/* Primary CTA */}
                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={product.stockQty === 0}
                    onClick={() => {
                      onAddToCart(product.id, calc.safeQty);
                      onClose();
                      onOpenCart();
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:bg-[#1E242E] disabled:text-[#667387] text-white rounded-md transition-colors cursor-pointer"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    Dodaj {calc.safeQty} {product.unit} i przejdź do koszyka
                  </button>
                  <button
                    type="button"
                    disabled={product.stockQty === 0}
                    onClick={() => {
                      onAddToCart(product.id, calc.safeQty);
                      onClose();
                    }}
                    className="px-4 py-3 text-sm font-medium text-[#E6EBF1] bg-[#181D25] hover:bg-[#222935] border border-[#2B3442] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Dodaj i kupuj dalej
                  </button>
                </div>
              </div>
            ) : (
              <DppPassportView product={product} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
