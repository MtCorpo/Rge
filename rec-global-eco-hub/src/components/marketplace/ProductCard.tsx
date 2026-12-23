import { useEffect, useState } from 'react';
import { Check, Eye, EyeOff, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { CATEGORY_LABELS, type Product } from '../../types';
import { formatNumber, formatPln } from '../../utils/format';
import { SafeImage } from '../SafeImage';

interface ProductCardProps {
  product: Product;
  isAdminMode: boolean;
  onOpenDetail: (product: Product, initialTab?: 'order' | 'dpp') => void;
  onAddToCart: (productId: string, qty: number) => void;
  onQuickSave: (
    productId: string,
    patch: Partial<Pick<Product, 'priceNetPln' | 'stockQty' | 'isActive'>>,
  ) => Promise<void>;
  onEditFull: (product: Product) => void;
  onDelete: (productId: string) => void;
}

export function ProductCard({
  product,
  isAdminMode,
  onOpenDetail,
  onAddToCart,
  onQuickSave,
  onEditFull,
  onDelete,
}: ProductCardProps) {
  const [priceDraft, setPriceDraft] = useState(String(product.priceNetPln));
  const [stockDraft, setStockDraft] = useState(String(product.stockQty));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPriceDraft(String(product.priceNetPln));
    setStockDraft(String(product.stockQty));
  }, [product.priceNetPln, product.stockQty]);

  const parsedPrice = Number(priceDraft.replace(',', '.'));
  const parsedStock = Number(stockDraft);
  const isDirty =
    Number.isFinite(parsedPrice) &&
    Number.isFinite(parsedStock) &&
    (parsedPrice !== product.priceNetPln || Math.round(parsedStock) !== product.stockQty);

  const stockLabel =
    product.stockQty === 0
      ? 'Brak na stanie'
      : product.stockQty < product.minOrderB2B
        ? `Niski stan · ${formatNumber(product.stockQty)} ${product.unit}`
        : `Dostępny · ${formatNumber(product.stockQty)} ${product.unit}`;

  const stockTone =
    product.stockQty === 0
      ? 'text-red-400'
      : product.stockQty < product.minOrderB2B
        ? 'text-amber-400'
        : 'text-emerald-400';

  const handleQuickSave = async () => {
    if (!isDirty) return;
    setSaving(true);
    try {
      await onQuickSave(product.id, {
        priceNetPln: Math.max(0, parsedPrice),
        stockQty: Math.max(0, Math.round(parsedStock)),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <article
      className={`group flex flex-col bg-[#12161C] border rounded-lg overflow-hidden transition-transform duration-150 hover:-translate-y-0.5 ${
        product.isActive ? 'border-[#252C37] hover:border-[#3A4658]' : 'border-[#252C37] opacity-65'
      }`}
    >
      {/* Primary product photography (~65% visual weight, uniform 4:3 ratio) */}
      <button
        type="button"
        onClick={() => onOpenDetail(product)}
        className="relative aspect-[4/3] w-full bg-[#0D1015] overflow-hidden text-left cursor-pointer"
        aria-label={`Otwórz szczegóły i kartę DPP dla ${product.name}`}
      >
        <SafeImage
          src={product.imageUrl}
          alt={product.name}
          fallbackLabel={product.sku}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent px-4 py-3 flex items-center justify-between text-[11px] text-[#E6EBF1]">
          <span className="font-mono tabular-nums">{product.dppCode}</span>
          <span className="font-mono tabular-nums">{product.recycledContentPct}% recykling</span>
        </div>
      </button>

      {/* Identical field order across every card */}
      <div className="flex-1 flex flex-col p-4 sm:p-5 gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-[#94A0B2] truncate">
            <span>{CATEGORY_LABELS[product.category]}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[11px] tabular-nums">{product.sku}</span>
            {!product.isActive && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400">Ukryty</span>
              </>
            )}
          </div>
          <h3 className="text-base font-semibold text-[#E6EBF1] leading-snug line-clamp-2 min-h-[2.75rem]">
            <button
              type="button"
              onClick={() => onOpenDetail(product)}
              className="text-left hover:text-emerald-300 transition-colors cursor-pointer"
            >
              {product.name}
            </button>
          </h3>
          <p className="text-xs text-[#7D8A9C] truncate">
            Odpowiednik: {product.equivalentOf}
          </p>
        </div>

        {/* Clean technical metadata line (zero-pill) */}
        <div className="flex items-center justify-between gap-2 text-xs text-[#94A0B2] pt-2 border-t border-[#1E242E]">
          <span className="truncate">{product.dimensions}</span>
          <span className="font-mono text-[11px] shrink-0 text-[#CBD5E1]">{product.fireClass}</span>
        </div>

        {/* Price & role-specific control bar pushed to bottom for horizontal baseline alignment */}
        <div className="mt-auto pt-2 space-y-3">
          {!isAdminMode ? (
            <>
              <div className="flex items-end justify-between gap-2">
                <div>
                  <div className="font-mono text-lg font-semibold text-[#E6EBF1] tabular-nums leading-none">
                    {formatPln(product.priceNetPln)}
                    <span className="text-xs font-sans font-normal text-[#94A0B2] ml-1">
                      netto / {product.unit}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#7D8A9C] mt-1 font-mono tabular-nums">
                    B2B -{product.b2bDiscountPct}% od {product.minOrderB2B} {product.unit}
                  </div>
                </div>
                <span className={`text-[11px] font-medium whitespace-nowrap ${stockTone}`}>
                  {stockLabel}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenDetail(product, 'dpp')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:text-[#E6EBF1] bg-[#181D25] hover:bg-[#212834] border border-[#2B3442] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Karta DPP
                </button>
                <button
                  type="button"
                  disabled={product.stockQty === 0}
                  onClick={() => onAddToCart(product.id, 1)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:bg-[#1E242E] disabled:text-[#667387] text-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {product.stockQty === 0 ? 'Niedostępny' : 'Do koszyka'}
                </button>
              </div>
            </>
          ) : (
            /* Admin inline price & stock management module */
            <div className="space-y-2.5 pt-1">
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-[#94A0B2] space-y-1">
                  <span>Cena netto (zł)</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={priceDraft}
                    onChange={(e) => setPriceDraft(e.target.value)}
                    className="w-full bg-[#0B0D10] border border-[#2E3746] focus:border-emerald-500 rounded px-2.5 py-1.5 text-xs font-mono text-[#E6EBF1] tabular-nums"
                  />
                </label>
                <label className="text-[11px] text-[#94A0B2] space-y-1">
                  <span>Stan ({product.unit})</span>
                  <input
                    type="number"
                    min="0"
                    value={stockDraft}
                    onChange={(e) => setStockDraft(e.target.value)}
                    className="w-full bg-[#0B0D10] border border-[#2E3746] focus:border-emerald-500 rounded px-2.5 py-1.5 text-xs font-mono text-[#E6EBF1] tabular-nums"
                  />
                </label>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!isDirty || saving}
                  onClick={() => void handleQuickSave()}
                  className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:bg-[#1A2029] disabled:text-[#667387] text-white rounded transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  {saving ? 'Zapis...' : 'Zapisz'}
                </button>
                <button
                  type="button"
                  onClick={() => void onQuickSave(product.id, { isActive: !product.isActive })}
                  title={product.isActive ? 'Ukryj przed klientami' : 'Aktywuj w katalogu'}
                  aria-label={product.isActive ? 'Ukryj produkt' : 'Aktywuj produkt'}
                  className="p-1.5 bg-[#181D25] hover:bg-[#232A36] border border-[#2B3442] text-[#CBD5E1] rounded transition-colors cursor-pointer"
                >
                  {product.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-amber-400" />}
                </button>
                <button
                  type="button"
                  onClick={() => onEditFull(product)}
                  title="Pełna edycja produktu i DPP"
                  aria-label="Edytuj produkt"
                  className="p-1.5 bg-[#181D25] hover:bg-[#232A36] border border-[#2B3442] text-[#CBD5E1] rounded transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(product.id)}
                  title="Usuń produkt"
                  aria-label="Usuń produkt"
                  className="p-1.5 bg-[#181D25] hover:bg-red-950/70 border border-[#2B3442] text-red-400 rounded transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
