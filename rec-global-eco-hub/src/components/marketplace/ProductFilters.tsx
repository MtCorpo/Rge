import { Search, X } from 'lucide-react';
import { CATEGORY_LABELS, type ProductCategory } from '../../types';

export type SortOption = 'default' | 'price-asc' | 'price-desc' | 'recycled-desc' | 'stock-desc';

interface ProductFiltersProps {
  search: string;
  onSearchChange: (val: string) => void;
  category: 'all' | ProductCategory;
  onCategoryChange: (cat: 'all' | ProductCategory) => void;
  fireClass: string;
  onFireClassChange: (fc: string) => void;
  inStockOnly: boolean;
  onInStockOnlyChange: (val: boolean) => void;
  sortBy: SortOption;
  onSortByChange: (val: SortOption) => void;
  fireClasses: string[];
  categoryCounts: Record<string, number>;
  totalShown: number;
  totalCatalog: number;
  onReset: () => void;
}

const CATEGORIES: Array<'all' | ProductCategory> = [
  'all',
  'plyty-budowlane',
  'plyty-wykonczeniowe',
  'plyty-konstrukcyjne',
  'kostka',
  'prefabrykaty',
  'akcesoria',
];

export function ProductFilters({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  fireClass,
  onFireClassChange,
  inStockOnly,
  onInStockOnlyChange,
  sortBy,
  onSortByChange,
  fireClasses,
  categoryCounts,
  totalShown,
  totalCatalog,
  onReset,
}: ProductFiltersProps) {
  const hasActiveFilters =
    search.trim().length > 0 || category !== 'all' || fireClass !== 'all' || inStockOnly;

  return (
    <div className="space-y-4 pb-6 border-b border-[#252C37]">
      {/* Category tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => {
          const isActive = category === cat;
          const label = cat === 'all' ? 'Wszystkie' : CATEGORY_LABELS[cat];
          const count = cat === 'all' ? totalCatalog : categoryCounts[cat] ?? 0;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onCategoryChange(cat)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#E6EBF1] text-[#0B0D10]'
                  : 'bg-[#12161C] text-[#94A0B2] hover:text-[#E6EBF1] border border-[#252C37]'
              }`}
            >
              {label}
              <span
                className={`ml-1.5 font-mono text-[11px] tabular-nums ${
                  isActive ? 'text-[#334155]' : 'text-[#667387]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Parameter controls row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-[#667387] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Szukaj po nazwie, SKU, zamienniku (G-K, OSB) lub kodzie DPP..."
            aria-label="Szukaj produktów w Marketplace"
            className="w-full bg-[#12161C] border border-[#252C37] focus:border-emerald-500 rounded-md pl-9 pr-3 py-2 text-xs text-[#E6EBF1] placeholder:text-[#5B6779]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2 text-[#94A0B2]">
            <span className="whitespace-nowrap">Klasa ogniowa</span>
            <select
              value={fireClass}
              onChange={(e) => onFireClassChange(e.target.value)}
              className="bg-[#12161C] border border-[#252C37] rounded-md px-2.5 py-2 text-xs text-[#E6EBF1]"
            >
              <option value="all">Wszystkie</option>
              {fireClasses.map((fc) => (
                <option key={fc} value={fc}>
                  {fc}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-[#94A0B2]">
            <span className="whitespace-nowrap">Sortuj</span>
            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value as SortOption)}
              className="bg-[#12161C] border border-[#252C37] rounded-md px-2.5 py-2 text-xs text-[#E6EBF1]"
            >
              <option value="default">Domyślnie</option>
              <option value="price-asc">Cena: od najniższej</option>
              <option value="price-desc">Cena: od najwyższej</option>
              <option value="recycled-desc">Udział recyklingu</option>
              <option value="stock-desc">Stan magazynowy</option>
            </select>
          </label>

          <label className="inline-flex items-center gap-2 text-[#CBD5E1] cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => onInStockOnlyChange(e.target.checked)}
              className="w-3.5 h-3.5 accent-emerald-500 rounded cursor-pointer"
            />
            <span>Dostępne od ręki</span>
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 text-xs text-[#94A0B2] hover:text-[#E6EBF1] whitespace-nowrap cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Wyczyść ({totalShown}/{totalCatalog})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
