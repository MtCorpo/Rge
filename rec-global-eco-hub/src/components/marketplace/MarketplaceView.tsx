import { useMemo, useState } from 'react';
import { Download, FileCheck2, LayoutGrid, Plus, ShoppingCart } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CATEGORY_LABELS, type Product, type ProductCategory } from '../../types';
import { formatNumber } from '../../utils/format';
import { downloadDppJson } from './DppPassportView';
import { ProductCard } from './ProductCard';
import { ProductDetailModal } from './ProductDetailModal';
import { ProductFilters, type SortOption } from './ProductFilters';
import { ProductFormModal } from './ProductFormModal';

interface MarketplaceViewProps {
  initialSearch?: string;
}

export function MarketplaceView({ initialSearch = '' }: MarketplaceViewProps) {
  const {
    products,
    effectiveRole,
    setPreviewRole,
    user,
    isRealAdmin,
    addToCart,
    cartCount,
    setCartOpen,
    saveProduct,
    quickUpdateProduct,
    deleteProduct,
  } = useApp();

  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState<'all' | ProductCategory>('all');
  const [fireClass, setFireClass] = useState('all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [catalogView, setCatalogView] = useState<'grid' | 'dpp'>('grid');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedModalTab, setSelectedModalTab] = useState<'order' | 'dpp'>('order');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [creatingProduct, setCreatingProduct] = useState(false);

  const openProductModal = (product: Product, initialTab: 'order' | 'dpp' = 'order') => {
    setSelectedModalTab(initialTab);
    setSelectedProduct(product);
  };

  const isAdminMode = effectiveRole === 'admin';

  // Clients see only active products; Admin sees both active and hidden drafts
  const visibleBase = useMemo(
    () => (isAdminMode ? products : products.filter((p) => p.isActive)),
    [products, isAdminMode],
  );

  const fireClasses = useMemo(
    () => Array.from(new Set(visibleBase.map((p) => p.fireClass))).sort(),
    [visibleBase],
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of visibleBase) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  }, [visibleBase]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = visibleBase.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (fireClass !== 'all' && p.fireClass !== fireClass) return false;
      if (inStockOnly && p.stockQty <= 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.equivalentOf.toLowerCase().includes(q) ||
        p.dppCode.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') sorted.sort((a, b) => a.priceNetPln - b.priceNetPln);
    if (sortBy === 'price-desc') sorted.sort((a, b) => b.priceNetPln - a.priceNetPln);
    if (sortBy === 'recycled-desc') sorted.sort((a, b) => b.recycledContentPct - a.recycledContentPct);
    if (sortBy === 'stock-desc') sorted.sort((a, b) => b.stockQty - a.stockQty);
    return sorted;
  }, [visibleBase, category, fireClass, inStockOnly, search, sortBy]);

  const summary = useMemo(() => {
    const totalStock = visibleBase.reduce((a, p) => a + p.stockQty, 0);
    const avgRecycled =
      visibleBase.length > 0
        ? Math.round(visibleBase.reduce((a, p) => a + p.recycledContentPct, 0) / visibleBase.length)
        : 0;
    return { totalStock, avgRecycled };
  }, [visibleBase]);

  const canSwitchToAdminView = !user || isRealAdmin;

  const resetFilters = () => {
    setSearch('');
    setCategory('all');
    setFireClass('all');
    setInStockOnly(false);
    setSortBy('default');
  };

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header / Role-aware availability bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs text-[#94A0B2]">
            MTC Grupa · Rec Global Eco · Paszportyzacja materiałowa DPP
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#E6EBF1] tracking-tight">
            Marketplace materiałów i akcesoriów budowlanych
          </h1>
          <p className="text-sm text-[#94A0B2] leading-relaxed">
            Płyty budowlane, wykończeniowe i konstrukcyjne (odpowiedniki G-K, OSB, płyt meblowych), kostka drenażowa, prefabrykaty modułowe oraz akcesoria montażowe produkowane przez mobilne jednostki OZE.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Logical split: Client browsing/ordering vs Admin price/stock edit */}
          {canSwitchToAdminView && (
            <div className="flex items-center p-1 bg-[#12161C] border border-[#252C37] rounded-md text-xs">
              <button
                type="button"
                onClick={() => setPreviewRole('client')}
                className={`px-3 py-1.5 rounded font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  !isAdminMode ? 'bg-[#252D3A] text-[#E6EBF1]' : 'text-[#94A0B2] hover:text-[#E6EBF1]'
                }`}
              >
                Widok Klienta
              </button>
              <button
                type="button"
                onClick={() => setPreviewRole('admin')}
                className={`px-3 py-1.5 rounded font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isAdminMode ? 'bg-emerald-600 text-white' : 'text-[#94A0B2] hover:text-[#E6EBF1]'
                }`}
              >
                Edycja Admina
              </button>
            </div>
          )}

          {isAdminMode ? (
            <button
              type="button"
              onClick={() => setCreatingProduct(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Dodaj produkt
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#181D25] hover:bg-[#222935] text-[#E6EBF1] border border-[#2E3746] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4 text-emerald-400" />
              Koszyk
              <span className="font-mono tabular-nums text-emerald-400">({cartCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Quiet 1-row metrics strip (no nested box clutter) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-4 border-y border-[#252C37]">
        <div>
          <div className="text-xs text-[#94A0B2]">Pozycje katalogowe</div>
          <div className="font-mono text-xl font-semibold text-[#E6EBF1] tabular-nums mt-0.5">
            {visibleBase.length}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#94A0B2]">Łączny stan magazynowy</div>
          <div className="font-mono text-xl font-semibold text-[#E6EBF1] tabular-nums mt-0.5">
            {formatNumber(summary.totalStock)} jedn.
          </div>
        </div>
        <div>
          <div className="text-xs text-[#94A0B2]">Średni udział recyklingu</div>
          <div className="font-mono text-xl font-semibold text-emerald-400 tabular-nums mt-0.5">
            {summary.avgRecycled}%
          </div>
        </div>
        <div>
          <div className="text-xs text-[#94A0B2]">Aktywny tryb dostępu</div>
          <div className="text-sm font-semibold text-[#E6EBF1] mt-1.5">
            {isAdminMode ? 'Administrator · Ceny i stany' : 'Klient · B2B i detal'}
          </div>
        </div>
      </div>

      {/* Workspace view switcher: Catalog Grid vs Digital Product Passport Registry */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center p-1 bg-[#12161C] border border-[#252C37] rounded-md text-xs">
          <button
            type="button"
            onClick={() => setCatalogView('grid')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-medium transition-colors whitespace-nowrap cursor-pointer ${
              catalogView === 'grid' ? 'bg-[#252D3A] text-[#E6EBF1]' : 'text-[#94A0B2] hover:text-[#E6EBF1]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Katalog materiałów
          </button>
          <button
            type="button"
            onClick={() => setCatalogView('dpp')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-medium transition-colors whitespace-nowrap cursor-pointer ${
              catalogView === 'dpp' ? 'bg-[#252D3A] text-[#E6EBF1]' : 'text-[#94A0B2] hover:text-[#E6EBF1]'
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5 text-emerald-400" />
            Rejestr paszportów DPP
          </button>
        </div>
        <span className="text-xs text-[#7D8A9C]">
          Każdy produkt posiada zweryfikowaną kartę ekologiczną DPP, ślad węglowy LCA i wskaźnik recyklingu.
        </span>
      </div>

      {/* Category & technical filters */}
      <ProductFilters
        search={search}
        onSearchChange={setSearch}
        category={category}
        onCategoryChange={setCategory}
        fireClass={fireClass}
        onFireClassChange={setFireClass}
        inStockOnly={inStockOnly}
        onInStockOnlyChange={setInStockOnly}
        sortBy={sortBy}
        onSortByChange={setSortBy}
        fireClasses={fireClasses}
        categoryCounts={categoryCounts}
        totalShown={filteredProducts.length}
        totalCatalog={visibleBase.length}
        onReset={resetFilters}
      />

      {/* 3-column uniform desktop product grid OR Digital Product Passport Registry */}
      {filteredProducts.length === 0 ? (
        <div className="py-16 text-center space-y-3 border border-[#252C37] rounded-lg bg-[#10141A]">
          <h2 className="text-base font-semibold text-[#E6EBF1]">Brak pasujących produktów</h2>
          <p className="text-xs text-[#94A0B2]">
            Zmień wybraną kategorię lub wyczyść filtr wyszukiwania, aby zobaczyć pełny katalog DPP.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 text-xs font-medium bg-[#181D25] hover:bg-[#222935] text-[#E6EBF1] border border-[#2B3442] rounded-md cursor-pointer"
          >
            Pokaż wszystkie produkty
          </button>
        </div>
      ) : catalogView === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isAdminMode={isAdminMode}
              onOpenDetail={openProductModal}
              onAddToCart={addToCart}
              onQuickSave={quickUpdateProduct}
              onEditFull={(p) => setEditingProduct(p)}
              onDelete={(id) => void deleteProduct(id)}
            />
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto border border-[#252C37] rounded-lg bg-[#0F1318]">
          <table className="w-full text-xs">
            <thead className="bg-[#12161C] text-[#94A0B2] text-left border-b border-[#252C37]">
              <tr>
                <th className="px-4 py-3 font-medium">Kod DPP / Partia</th>
                <th className="px-4 py-3 font-medium">Materiał i odpowiednik</th>
                <th className="px-4 py-3 font-medium text-right">Recykling</th>
                <th className="px-4 py-3 font-medium text-right">Uniknięte CO₂e</th>
                <th className="px-4 py-3 font-medium">Certyfikaty ekologiczne</th>
                <th className="px-4 py-3 font-medium">Jednostka OZE</th>
                <th className="px-4 py-3 font-medium text-right">Paszport DPP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E242E]">
              {filteredProducts.map((p) => (
                <tr key={p.id} className="hover:bg-[#141A23] transition-colors">
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="font-mono font-semibold text-emerald-400 tabular-nums">{p.dppCode}</div>
                    <div className="font-mono text-[11px] text-[#7D8A9C]">{p.dppBatch}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-medium text-[#E6EBF1]">{p.name}</div>
                    <div className="text-[11px] text-[#7D8A9C]">
                      {CATEGORY_LABELS[p.category]} · Odpowiednik: {p.equivalentOf}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <span className="font-mono font-semibold text-[#E6EBF1] tabular-nums">
                      {p.recycledContentPct}%
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                      -{formatNumber(p.co2SavedKgPerUnit, 1)} kg / {p.unit}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-[#CBD5E1] max-w-[260px]">
                    <div className="truncate" title={p.dppCert}>
                      {p.dppCert}
                    </div>
                    <div className="text-[11px] font-mono text-[#7D8A9C]">Ogniem: {p.fireClass}</div>
                  </td>
                  <td className="px-4 py-3.5 text-[#CBD5E1] whitespace-nowrap">{p.dppOriginUnit}</td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openProductModal(p, 'dpp')}
                        className="px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded transition-colors cursor-pointer"
                      >
                        Otwórz DPP
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadDppJson(p)}
                        title="Pobierz paszport JSON"
                        aria-label={`Pobierz JSON dla ${p.dppCode}`}
                        className="p-1.5 bg-[#181D25] hover:bg-[#222935] text-[#CBD5E1] border border-[#2B3442] rounded transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Single Product View + DPP Modal */}
      {selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          initialTab={selectedModalTab}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={addToCart}
          onOpenCart={() => setCartOpen(true)}
        />
      )}

      {/* Admin Add/Edit Modal */}
      {(creatingProduct || editingProduct) && (
        <ProductFormModal
          initial={editingProduct}
          onClose={() => {
            setCreatingProduct(false);
            setEditingProduct(null);
          }}
          onSave={saveProduct}
        />
      )}
    </div>
  );
}
