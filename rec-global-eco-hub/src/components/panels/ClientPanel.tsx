import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Download,
  FileCheck2,
  MapPin,
  Package,
  ShoppingCart,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  FLEET_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  REPORT_STATUS_LABELS,
  type OrderStatus,
  type Product,
} from '../../types';
import { formatNumber, formatPln, formatTimestamp } from '../../utils/format';
import { SafeImage } from '../SafeImage';
import { downloadDppJson } from '../marketplace/DppPassportView';
import { ProductDetailModal } from '../marketplace/ProductDetailModal';

interface ClientPanelProps {
  onGoToMap: () => void;
  onGoToMarketplace: () => void;
}

type ClientTab = 'orders' | 'fleet' | 'dpp' | 'profile';

const ORDER_STEPS: OrderStatus[] = ['new', 'confirmed', 'in_production', 'shipped', 'delivered'];

const ORDER_STATUS_TONE: Record<OrderStatus, string> = {
  new: 'text-sky-400',
  confirmed: 'text-emerald-300',
  in_production: 'text-amber-400',
  shipped: 'text-sky-300',
  delivered: 'text-emerald-400',
  cancelled: 'text-red-400',
};

export function ClientPanel({ onGoToMap, onGoToMarketplace }: ClientPanelProps) {
  const {
    user,
    profile,
    signInWithGoogle,
    orders,
    fleetUnits,
    products,
    workReports,
    addToCart,
    setCartOpen,
    updateOrderStatus,
    updateOwnProfile,
  } = useApp();

  const [tab, setTab] = useState<ClientTab>('orders');
  const [selectedDppProduct, setSelectedDppProduct] = useState<Product | null>(null);
  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || '');
  const [companyName, setCompanyName] = useState(profile?.companyName || '');
  const [nip, setNip] = useState(profile?.nip || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setCompanyName(profile?.companyName || '');
    setNip(profile?.nip || '');
    setPhone(profile?.phone || '');
  }, [profile, user]);

  const myOrders = user ? orders.filter((o) => o.userId === user.uid) : orders;
  const visibleUnits = fleetUnits.filter((u) => u.visibility !== 'internal');
  const activeProducts = products.filter((p) => p.isActive);

  const totalSpentGross = myOrders
    .filter((o) => o.status !== 'cancelled')
    .reduce((acc, o) => acc + o.totalGrossPln, 0);
  const totalCo2Saved = myOrders
    .filter((o) => o.status !== 'cancelled')
    .reduce((acc, o) => acc + o.totalCo2SavedKg, 0);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateOwnProfile({ displayName, companyName, nip, phone });
    } finally {
      setSavingProfile(false);
    }
  };

  const downloadDpp = (p: Product) => {
    downloadDppJson(p);
  };

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs text-[#94A0B2]">
            Panel Klienta · {user ? user.email : 'Podgląd demo (zaloguj się, aby synchronizować zamówienia)'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#E6EBF1]">
            Twoje zamówienia, prace i paszporty DPP
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!user && (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              Zaloguj się przez Google
            </button>
          )}
          <button
            type="button"
            onClick={onGoToMarketplace}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#181D25] hover:bg-[#222935] text-[#E6EBF1] border border-[#2B3442] rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <ShoppingCart className="w-3.5 h-3.5 text-emerald-400" />
            Przejdź do Marketplace
          </button>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-4 border-y border-[#252C37]">
        <div>
          <div className="text-xs text-[#94A0B2]">Zamówienia</div>
          <div className="font-mono text-xl font-semibold text-[#E6EBF1] tabular-nums mt-0.5">
            {myOrders.length}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#94A0B2]">Wartość realizacji (brutto)</div>
          <div className="font-mono text-xl font-semibold text-[#E6EBF1] tabular-nums mt-0.5">
            {formatPln(totalSpentGross)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#94A0B2]">Uniknięta emisja CO₂</div>
          <div className="font-mono text-xl font-semibold text-emerald-400 tabular-nums mt-0.5">
            {formatNumber(totalCo2Saved, 0)} kg
          </div>
        </div>
        <div>
          <div className="text-xs text-[#94A0B2]">Dostępne jednostki na mapie</div>
          <div className="font-mono text-xl font-semibold text-[#E6EBF1] tabular-nums mt-0.5">
            {visibleUnits.length}
          </div>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-[#252C37]">
        {(
          [
            { id: 'orders', label: 'Historia zamówień', icon: Package },
            { id: 'fleet', label: 'Jednostki i postęp prac', icon: MapPin },
            { id: 'dpp', label: 'Karty materiałowe DPP', icon: FileCheck2 },
            { id: 'profile', label: 'Dane firmy / B2B', icon: UserIcon },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-3 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-emerald-500 text-[#E6EBF1]'
                  : 'border-transparent text-[#94A0B2] hover:text-[#E6EBF1]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {myOrders.length === 0 ? (
            <div className="py-16 text-center space-y-3 bg-[#10141A] border border-[#252C37] rounded-lg">
              <h2 className="text-base font-semibold text-[#E6EBF1]">Brak złożonych zamówień</h2>
              <p className="text-xs text-[#94A0B2] max-w-sm mx-auto">
                Wybierz materiały budowlane lub akcesoria w Marketplace, oblicz wolumen i złóż pierwsze zamówienie B2B lub indywidualne.
              </p>
              <button
                type="button"
                onClick={onGoToMarketplace}
                className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md cursor-pointer"
              >
                Otwórz katalog
              </button>
            </div>
          ) : (
            myOrders.map((order) => {
              const currentStepIdx = ORDER_STEPS.indexOf(order.status);
              return (
                <article
                  key={order.id}
                  className="bg-[#12161C] border border-[#252C37] rounded-lg p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A0B2]">
                        <span className="font-mono font-semibold text-[#E6EBF1] tabular-nums">
                          {order.orderNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-medium ${ORDER_STATUS_TONE[order.status]}`}>
                          {ORDER_STATUS_LABELS[order.status]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{order.customerType === 'b2b' ? 'Zamówienie B2B' : 'Indywidualne'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatTimestamp(order.createdAt, order.createdAtIso)}
                        </span>
                      </div>
                      <div className="text-xs text-[#94A0B2] mt-1">
                        Dostawa: {order.deliveryAddress}, {order.deliveryPostal} {order.deliveryCity}
                        {order.assignedUnitCode && (
                          <span className="ml-2 text-[#E6EBF1]">
                            · Realizacja: <span className="font-mono">{order.assignedUnitCode}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right">
                        <div className="font-mono text-base font-semibold text-[#E6EBF1] tabular-nums">
                          {formatPln(order.totalGrossPln)}
                        </div>
                        <div className="text-[11px] text-emerald-400 font-mono tabular-nums">
                          -{formatNumber(order.totalCo2SavedKg, 0)} kg CO₂e
                        </div>
                      </div>
                      {order.status === 'new' && (
                        <button
                          type="button"
                          onClick={() => void updateOrderStatus(order.id, 'cancelled')}
                          className="px-3 py-1.5 text-xs text-red-300 bg-[#181D25] hover:bg-red-950/60 border border-[#2E3746] rounded cursor-pointer"
                        >
                          Anuluj
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Linear fulfillment tracker */}
                  {order.status !== 'cancelled' && (
                    <div className="grid grid-cols-5 gap-2 pt-1">
                      {ORDER_STEPS.map((st, idx) => {
                        const completed = idx <= currentStepIdx;
                        return (
                          <div key={st} className="space-y-1.5">
                            <div
                              className={`h-1.5 rounded-sm ${
                                completed ? 'bg-emerald-500' : 'bg-[#202631]'
                              }`}
                            />
                            <div
                              className={`text-[11px] truncate ${
                                completed ? 'text-[#E6EBF1] font-medium' : 'text-[#667387]'
                              }`}
                            >
                              {ORDER_STATUS_LABELS[st]}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Items table */}
                  <div className="overflow-x-auto pt-2 border-t border-[#1F2631]">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-[#7D8A9C] text-left">
                          <th className="py-1.5 font-medium">SKU</th>
                          <th className="py-1.5 font-medium">Produkt</th>
                          <th className="py-1.5 font-medium text-right">Ilość</th>
                          <th className="py-1.5 font-medium text-right">Cena netto</th>
                          <th className="py-1.5 font-medium text-right">Wartość netto</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1C222C]">
                        {order.items.map((item, i) => (
                          <tr key={`${item.sku}-${i}`}>
                            <td className="py-2 font-mono text-[#94A0B2] tabular-nums">{item.sku}</td>
                            <td className="py-2 text-[#E6EBF1]">{item.name}</td>
                            <td className="py-2 text-right font-mono tabular-nums text-[#CBD5E1]">
                              {formatNumber(item.qty)} {item.unit}
                            </td>
                            <td className="py-2 text-right font-mono tabular-nums text-[#94A0B2]">
                              {formatPln(item.unitPriceNet)}
                            </td>
                            <td className="py-2 text-right font-mono tabular-nums text-[#E6EBF1]">
                              {formatPln(item.lineNetPln)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {tab === 'fleet' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleUnits.map((unit) => (
              <article
                key={unit.id}
                className="bg-[#12161C] border border-[#252C37] rounded-lg overflow-hidden flex flex-col"
              >
                <div className="aspect-video bg-[#0B0D10] relative">
                  <SafeImage
                    src={unit.galleryUrls[0] || ''}
                    alt={unit.name}
                    className="w-full h-full object-cover"
                    fallbackLabel={unit.code}
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3.5 py-2.5 flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-white">{unit.code}</span>
                    <span className="text-emerald-400">{FLEET_STATUS_LABELS[unit.status]}</span>
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col gap-2.5 text-xs">
                  <div>
                    <h3 className="text-sm font-semibold text-[#E6EBF1]">{unit.city} · {unit.name}</h3>
                    <p className="text-[#94A0B2] mt-0.5 truncate">{unit.workStage}</p>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between font-mono tabular-nums">
                      <span className="text-[#94A0B2]">Postęp zmiany</span>
                      <span className="text-[#E6EBF1]">{unit.shiftProgress}%</span>
                    </div>
                    <div className="h-1.5 bg-[#0B0D10] rounded-sm overflow-hidden">
                      <div className="h-full bg-emerald-500" style={{ width: `${unit.shiftProgress}%` }} />
                    </div>
                  </div>
                  <div className="mt-auto pt-2 border-t border-[#1F2631] flex items-center justify-between">
                    <span className="font-mono text-[#94A0B2] tabular-nums">
                      {formatNumber(unit.processedKgShift)} kg
                    </span>
                    <button
                      type="button"
                      onClick={onGoToMap}
                      className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer"
                    >
                      Podgląd live
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-semibold text-[#E6EBF1]">Twoje zgłoszenia i weryfikacje prac</h2>
            {workReports.length === 0 ? (
              <p className="text-xs text-[#94A0B2]">
                Brak wysłanych zgłoszeń. Otwórz dowolną jednostkę na mapie live, aby zgłosić weryfikację lub uwagę.
              </p>
            ) : (
              <div className="overflow-x-auto border border-[#252C37] rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-[#12161C] text-[#94A0B2] text-left">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Jednostka</th>
                      <th className="px-4 py-2.5 font-medium">Tytuł</th>
                      <th className="px-4 py-2.5 font-medium text-right">Postęp</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 font-medium text-right">Data</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E242E] bg-[#0F1318]">
                    {workReports.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-2.5 font-mono text-[#E6EBF1]">{r.unitCode}</td>
                        <td className="px-4 py-2.5 text-[#CBD5E1]">{r.title}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#E6EBF1]">
                          {r.reportedProgress}%
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={
                              r.status === 'approved'
                                ? 'text-emerald-400'
                                : r.status === 'rejected'
                                  ? 'text-red-400'
                                  : 'text-amber-400'
                            }
                          >
                            {REPORT_STATUS_LABELS[r.status]}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#7D8A9C]">
                          {formatTimestamp(r.createdAt, r.createdAtIso)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'dpp' && (
        <div className="overflow-x-auto border border-[#252C37] rounded-lg">
          <table className="w-full text-xs">
            <thead className="bg-[#12161C] text-[#94A0B2] text-left">
              <tr>
                <th className="px-4 py-3 font-medium">Kod DPP</th>
                <th className="px-4 py-3 font-medium">Materiał / Odpowiednik</th>
                <th className="px-4 py-3 font-medium">Partia / Źródło</th>
                <th className="px-4 py-3 font-medium text-right">Recykling</th>
                <th className="px-4 py-3 font-medium">Klasa ogniowa</th>
                <th className="px-4 py-3 font-medium text-right">Akcje</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E242E] bg-[#0F1318]">
              {activeProducts.map((p) => (
                <tr key={p.id} className="hover:bg-[#141921]">
                  <td className="px-4 py-3 font-mono text-emerald-400 whitespace-nowrap">{p.dppCode}</td>
                  <td className="px-4 py-3">
                    <div className="text-[#E6EBF1] font-medium">{p.name}</div>
                    <div className="text-[#7D8A9C]">{p.equivalentOf}</div>
                  </td>
                  <td className="px-4 py-3 text-[#CBD5E1]">
                    <div className="font-mono">{p.dppBatch}</div>
                    <div className="text-[#7D8A9C]">{p.dppOriginUnit}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#E6EBF1]">
                    {p.recycledContentPct}%
                  </td>
                  <td className="px-4 py-3 font-mono text-[#CBD5E1]">{p.fireClass}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedDppProduct(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#181D25] hover:bg-[#222935] text-[#E6EBF1] border border-[#2B3442] rounded cursor-pointer"
                      >
                        <FileCheck2 className="w-3.5 h-3.5 text-emerald-400" />
                        Karta DPP
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadDpp(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#181D25] hover:bg-[#222935] text-[#CBD5E1] border border-[#2B3442] rounded cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          addToCart(p.id, 1);
                          setCartOpen(true);
                        }}
                        className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded cursor-pointer"
                      >
                        Zamów
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="max-w-xl bg-[#12161C] border border-[#252C37] rounded-lg p-6 space-y-4 text-xs"
        >
          <div>
            <h2 className="text-base font-semibold text-[#E6EBF1]">Dane klienta i rozliczenia B2B</h2>
            <p className="text-[#94A0B2] mt-0.5">
              Dane wykorzystywane automatycznie podczas składania zamówień w Marketplace.
            </p>
          </div>
          <label className="space-y-1 block text-[#94A0B2]">
            <span>Imię i nazwisko</span>
            <input
              type="text"
              required
              maxLength={120}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-3 py-2 text-[#E6EBF1]"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block text-[#94A0B2]">
              <span>Nazwa firmy (B2B)</span>
              <input
                type="text"
                maxLength={160}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-3 py-2 text-[#E6EBF1]"
              />
            </label>
            <label className="space-y-1 block text-[#94A0B2]">
              <span>NIP</span>
              <input
                type="text"
                maxLength={24}
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-3 py-2 font-mono text-[#E6EBF1]"
              />
            </label>
          </div>
          <label className="space-y-1 block text-[#94A0B2]">
            <span>Telefon kontaktowy</span>
            <input
              type="tel"
              maxLength={32}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-3 py-2 font-mono text-[#E6EBF1]"
            />
          </label>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-md cursor-pointer"
          >
            {savingProfile ? 'Zapisywanie...' : 'Zapisz dane profilu'}
          </button>
        </form>
      )}

      {selectedDppProduct && (
        <ProductDetailModal
          product={selectedDppProduct}
          initialTab="dpp"
          onClose={() => setSelectedDppProduct(null)}
          onAddToCart={addToCart}
          onOpenCart={() => setCartOpen(true)}
        />
      )}
    </div>
  );
}
