import { useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  BarChart3,
  Check,
  ClipboardCheck,
  Database,
  Lock,
  Package,
  Pencil,
  Plug,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import {
  CATEGORY_LABELS,
  CONNECTOR_TYPE_LABELS,
  FLEET_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  REPORT_STATUS_LABELS,
  REPORT_TYPE_LABELS,
  type ApiConnector,
  type ConnectorAuthType,
  type ConnectorMode,
  type ConnectorSourceType,
  type FleetStatus,
  type FleetUnit,
  type FleetVisibility,
  type LogCategory,
  type OrderStatus,
  type Product,
  type UserRole,
} from '../../types';
import { formatNumber, formatPln, formatTimestamp } from '../../utils/format';
import { ProductFormModal } from '../marketplace/ProductFormModal';
import { FleetUnitFormModal } from './FleetUnitFormModal';

export type AdminSection =
  | 'overview'
  | 'fleet'
  | 'reports'
  | 'products'
  | 'orders'
  | 'users'
  | 'api'
  | 'logs';

interface AdminPanelProps {
  initialSection?: AdminSection;
}

const NAV_ITEMS: Array<{ id: AdminSection; label: string; icon: typeof BarChart3 }> = [
  { id: 'overview', label: 'Przegląd', icon: BarChart3 },
  { id: 'fleet', label: 'Flota i zmiany', icon: Truck },
  { id: 'reports', label: 'Kontrola prac', icon: ClipboardCheck },
  { id: 'products', label: 'Marketplace', icon: ShoppingBag },
  { id: 'orders', label: 'Zamówienia', icon: Package },
  { id: 'users', label: 'Użytkownicy i role', icon: Users },
  { id: 'api', label: 'Połączenia API', icon: Plug },
  { id: 'logs', label: 'Logi operacyjne', icon: Activity },
];

export function AdminPanel({ initialSection = 'overview' }: AdminPanelProps) {
  const {
    user,
    isRealAdmin,
    signInWithGoogle,
    dbSeeded,
    seedFirestoreData,
    seedingBusy,
    fleetUnits,
    products,
    orders,
    workReports,
    apiConnectors,
    usersList,
    logs,
    saveFleetUnit,
    updateUnitShiftAndStatus,
    deleteFleetUnit,
    reviewWorkReport,
    saveProduct,
    quickUpdateProduct,
    deleteProduct,
    updateOrderStatus,
    saveConnector,
    deleteConnector,
    syncConnectorNow,
    updateUserRoleAndStatus,
  } = useApp();

  const [section, setSection] = useState<AdminSection>(initialSection);
  const [editingUnit, setEditingUnit] = useState<FleetUnit | null>(null);
  const [creatingUnit, setCreatingUnit] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [logFilter, setLogFilter] = useState<'all' | LogCategory>('all');

  // New connector form
  const [showConnForm, setShowConnForm] = useState(false);
  const [connName, setConnName] = useState('');
  const [connType, setConnType] = useState<ConnectorSourceType>('telemetry');
  const [connUrl, setConnUrl] = useState('https://');
  const [connAuth, setConnAuth] = useState<ConnectorAuthType>('none');
  const [connHeader, setConnHeader] = useState('Authorization');
  const [connMode, setConnMode] = useState<ConnectorMode>('demo');
  const [connInterval, setConnInterval] = useState(60);
  const [connNotes, setConnNotes] = useState('');

  // Inline edits for product table
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});

  const pendingReportsCount = workReports.filter((r) => r.status === 'pending').length;
  const activeOrdersRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((acc, o) => acc + o.totalGrossPln, 0);
  const totalProcessedKg = fleetUnits.reduce((acc, u) => acc + u.processedKgShift, 0);

  const fleetChartData = useMemo(
    () =>
      fleetUnits.map((u) => ({
        code: u.code,
        wyprodukowano: u.producedUnitsShift,
        cel: u.targetUnitsShift,
      })),
    [fleetUnits],
  );

  const filteredLogs = useMemo(
    () => (logFilter === 'all' ? logs : logs.filter((l) => l.category === logFilter)),
    [logs, logFilter],
  );

  // Strict RBAC guard when signed in as a regular Client user
  if (user && !isRealAdmin) {
    return (
      <div className="max-w-lg mx-auto px-6 py-24 text-center space-y-4">
        <Lock className="w-8 h-8 text-amber-400 mx-auto" />
        <h1 className="text-xl font-semibold text-[#E6EBF1]">Brak uprawnień administratora</h1>
        <p className="text-sm text-[#94A0B2] leading-relaxed">
          Twoje konto ({user.email}) posiada rolę Klienta. Poproś administratora Rec Global Eco o nadanie uprawnień lub przełącz się do Panelu Klienta.
        </p>
      </div>
    );
  }

  const handleCreateConnector = async (e: FormEvent) => {
    e.preventDefault();
    await saveConnector({
      name: connName,
      sourceType: connType,
      endpointUrl: connUrl,
      authType: connAuth,
      authHeaderName: connAuth === 'none' ? '' : connHeader,
      mode: connMode,
      pollIntervalSec: connInterval,
      isEnabled: true,
      lastSyncIso: new Date().toISOString(),
      lastSyncStatus: connMode === 'demo' ? 'demo' : 'ok',
      lastSyncMessage: connMode === 'demo' ? 'Utworzono w trybie Demo/Mock.' : 'Gotowy do pierwszej synchronizacji Live.',
      mappingNotes: connNotes,
    });
    setConnName('');
    setConnUrl('https://');
    setConnNotes('');
    setShowConnForm(false);
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-[calc(100vh-64px)]">
      {/* Sidebar navigation (250px desktop) */}
      <aside className="w-full lg:w-[250px] shrink-0 bg-[#0F1318] border-b lg:border-b-0 lg:border-r border-[#252C37] p-4 flex flex-col gap-4">
        <div className="px-2">
          <div className="text-xs font-semibold text-[#E6EBF1]">Panel Administratora</div>
          <div className="text-[11px] text-[#7D8A9C] mt-0.5 truncate">
            {isRealAdmin ? user?.email : 'Podgląd lokalny (Demo)'}
          </div>
        </div>

        <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            const badge = item.id === 'reports' && pendingReportsCount > 0 ? pendingReportsCount : null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#1F2733] text-[#E6EBF1]'
                    : 'text-[#94A0B2] hover:text-[#E6EBF1] hover:bg-[#161B23]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </span>
                {badge !== null && (
                  <span className="font-mono text-[11px] text-amber-400 tabular-nums">{badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block mt-auto pt-4 border-t border-[#252C37] px-2 space-y-2 text-[11px] text-[#7D8A9C]">
          <div>Baza: {isRealAdmin && dbSeeded ? 'Firestore (Live)' : 'Lokalny stan Demo'}</div>
          {!user && (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full py-2 px-3 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md cursor-pointer"
            >
              Zaloguj jako Admin
            </button>
          )}
        </div>
      </aside>

      {/* Main console viewport */}
      <div className="flex-1 overflow-y-auto p-5 lg:p-8 space-y-6 max-w-[1400px]">
        {/* Contextual notice if signed out or unseeded Firestore */}
        {!user && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-[#141A22] border border-[#2B3442] rounded-lg text-xs">
            <span className="text-[#CBD5E1]">
              Przeglądasz Panel Administratora w trybie demo. Zmiany działają lokalnie — zaloguj się przez Google (<span className="font-mono">rec.global2@gmail.com</span>), aby zapisywać dane w bazie Firestore.
            </span>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-3.5 py-1.5 font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded whitespace-nowrap shrink-0 cursor-pointer"
            >
              Zaloguj Google
            </button>
          </div>
        )}

        {isRealAdmin && !dbSeeded && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-[#121C18] border border-emerald-700/50 rounded-lg text-xs">
            <div className="flex items-center gap-2.5 text-emerald-200">
              <Database className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Baza Firestore jest pusta. Załaduj zestaw startowy (6 jednostek mobilnych, 8 produktów DPP, 3 konektory API), aby pracować na żywych danych w chmurze.
              </span>
            </div>
            <button
              type="button"
              disabled={seedingBusy}
              onClick={() => void seedFirestoreData()}
              className="px-4 py-2 font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded whitespace-nowrap shrink-0 cursor-pointer"
            >
              {seedingBusy ? 'Zapisywanie...' : 'Zasil bazę Firestore'}
            </button>
          </div>
        )}

        {section === 'overview' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-semibold text-[#E6EBF1]">Przegląd operacyjny MTC Grupa</h1>
              <p className="text-xs text-[#94A0B2] mt-1">
                Zbiorczy stan floty mobilnej Rec Global Eco, weryfikacji prac oraz sprzedaży Marketplace.
              </p>
            </div>

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 py-4 border-y border-[#252C37]">
              <div>
                <div className="text-xs text-[#94A0B2]">Jednostki aktywne</div>
                <div className="font-mono text-2xl font-semibold text-[#E6EBF1] tabular-nums mt-1">
                  {fleetUnits.filter((u) => u.status === 'active').length} / {fleetUnits.length}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#94A0B2]">Przerób surowca (zmiana)</div>
                <div className="font-mono text-2xl font-semibold text-[#E6EBF1] tabular-nums mt-1">
                  {formatNumber(totalProcessedKg)} kg
                </div>
              </div>
              <div>
                <div className="text-xs text-[#94A0B2]">Wartość zamówień brutto</div>
                <div className="font-mono text-2xl font-semibold text-emerald-400 tabular-nums mt-1">
                  {formatPln(activeOrdersRevenue)}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#94A0B2]">Raporty do zatwierdzenia</div>
                <div className="font-mono text-2xl font-semibold text-amber-400 tabular-nums mt-1">
                  {pendingReportsCount}
                </div>
              </div>
            </div>

            <div className="bg-[#12161C] border border-[#252C37] rounded-lg p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#E6EBF1]">
                  Realizacja celów produkcyjnych zmian (jednostki na zmianę)
                </h2>
                <span className="text-xs text-[#94A0B2]">Wyprodukowano vs Cel</span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={fleetChartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="#1F2631" strokeDasharray="3 3" />
                    <XAxis dataKey="code" stroke="#7D8A9C" tick={{ fontSize: 12 }} />
                    <YAxis stroke="#7D8A9C" tick={{ fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#12161C',
                        borderColor: '#2B3442',
                        fontSize: '12px',
                        color: '#E6EBF1',
                      }}
                    />
                    <Bar dataKey="cel" name="Cel zmiany" fill="#2A3341" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="wyprodukowano" name="Wyprodukowano" fill="#10B981" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {section === 'fleet' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-semibold text-[#E6EBF1]">Flota mobilna i harmonogram zmian</h1>
                <p className="text-xs text-[#94A0B2] mt-0.5">
                  Zarządzaj pinezkami na mapie live, widocznością dla klientów, statusami i postępem zmian.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreatingUnit(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Dodaj jednostkę
              </button>
            </div>

            <div className="overflow-x-auto border border-[#252C37] rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-[#12161C] text-[#94A0B2] text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium">Kod / Miasto</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Widoczność</th>
                    <th className="px-4 py-3 font-medium">Zmiana / Operator</th>
                    <th className="px-4 py-3 font-medium text-right">Postęp</th>
                    <th className="px-4 py-3 font-medium text-right">EMS / LiFePO4</th>
                    <th className="px-4 py-3 font-medium text-right">Akcje</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E242E] bg-[#0F1318]">
                  {fleetUnits.map((u) => (
                    <tr key={u.id} className="hover:bg-[#141921]">
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-[#E6EBF1]">{u.code} · {u.city}</div>
                        <div className="text-[#7D8A9C] max-w-[220px] truncate">{u.siteName}</div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={u.status}
                          onChange={(e) =>
                            void updateUnitShiftAndStatus(u.id, { status: e.target.value as FleetStatus })
                          }
                          className="bg-[#0B0D10] border border-[#2B3442] rounded px-2 py-1 text-xs text-[#E6EBF1]"
                        >
                          {(Object.keys(FLEET_STATUS_LABELS) as FleetStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {FLEET_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={u.visibility}
                          onChange={(e) =>
                            void updateUnitShiftAndStatus(u.id, {
                              visibility: e.target.value as FleetVisibility,
                            })
                          }
                          className="bg-[#0B0D10] border border-[#2B3442] rounded px-2 py-1 text-xs text-[#CBD5E1]"
                        >
                          <option value="public">Publiczna</option>
                          <option value="client">Klient</option>
                          <option value="internal">Wewnętrzna</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-[#CBD5E1]">
                        <div>{u.shiftMode}</div>
                        <div className="text-[#7D8A9C]">{u.operatorName}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#E6EBF1]">
                        {u.shiftProgress}%
                        <div className="text-[11px] text-[#7D8A9C]">{formatNumber(u.processedKgShift)} kg</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        <div className="text-[#E6EBF1]">{u.batteryLifepo4Pct}%</div>
                        <div className={u.emsNetKw >= 0 ? 'text-emerald-400' : 'text-amber-400'}>
                          {u.emsNetKw >= 0 ? `+${u.emsNetKw}` : u.emsNetKw} kW
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingUnit(u)}
                            aria-label={`Edytuj ${u.code}`}
                            className="p-1.5 bg-[#181D25] hover:bg-[#222935] border border-[#2B3442] text-[#CBD5E1] rounded cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteFleetUnit(u.id)}
                            aria-label={`Usuń ${u.code}`}
                            className="p-1.5 bg-[#181D25] hover:bg-red-950/60 border border-[#2B3442] text-red-400 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'reports' && (
          <div className="space-y-4">
            <div>
              <h1 className="text-xl font-semibold text-[#E6EBF1]">Kontrola i zatwierdzanie prac w terenie</h1>
              <p className="text-xs text-[#94A0B2] mt-0.5">
                Zatwierdzenie raportu automatycznie aktualizuje procent postępu i przerób (kg) na karcie jednostki na mapie live.
              </p>
            </div>

            {workReports.length === 0 ? (
              <div className="p-12 text-center border border-[#252C37] rounded-lg text-xs text-[#94A0B2]">
                Brak raportów prac do weryfikacji.
              </div>
            ) : (
              <div className="divide-y divide-[#252C37] border border-[#252C37] rounded-lg bg-[#12161C]">
                {workReports.map((rep) => (
                  <div key={rep.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A0B2]">
                        <span className="font-mono font-semibold text-[#E6EBF1]">{rep.unitCode}</span>
                        <span aria-hidden="true">·</span>
                        <span>{REPORT_TYPE_LABELS[rep.reportType]}</span>
                        <span aria-hidden="true">·</span>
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
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatTimestamp(rep.createdAt, rep.createdAtIso)}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#E6EBF1]">{rep.title}</div>
                      {rep.notes && <p className="text-xs text-[#94A0B2] leading-relaxed">{rep.notes}</p>}
                      <div className="text-[11px] text-[#7D8A9C]">
                        Autor: {rep.authorName} ({rep.authorRole === 'admin' ? 'Operator/Admin' : 'Klient'}) · Zgłoszono:{' '}
                        <span className="font-mono text-[#CBD5E1] tabular-nums">
                          {rep.reportedProgress}% / {formatNumber(rep.processedKg)} kg
                        </span>
                      </div>
                    </div>

                    {rep.status === 'pending' ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void reviewWorkReport(rep.id, 'approved', true)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md cursor-pointer whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Zatwierdź i zastosuj
                        </button>
                        <button
                          type="button"
                          onClick={() => void reviewWorkReport(rep.id, 'rejected', false)}
                          className="px-3 py-2 text-xs font-medium bg-[#181D25] hover:bg-red-950/60 text-red-300 border border-[#2B3442] rounded-md cursor-pointer"
                        >
                          Odrzuć
                        </button>
                      </div>
                    ) : (
                      <div className="text-[11px] text-[#7D8A9C] shrink-0">
                        Zweryfikował: {rep.reviewedBy || 'Administrator'}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {section === 'products' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-semibold text-[#E6EBF1]">Zarządzanie katalogiem Marketplace</h1>
                <p className="text-xs text-[#94A0B2] mt-0.5">
                  Szybka edycja cen netto, stanów magazynowych, widoczności i paszportów DPP.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreatingProduct(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Dodaj produkt
              </button>
            </div>

            <div className="overflow-x-auto border border-[#252C37] rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-[#12161C] text-[#94A0B2] text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium">SKU / DPP</th>
                    <th className="px-4 py-3 font-medium">Produkt</th>
                    <th className="px-4 py-3 font-medium">Kategoria</th>
                    <th className="px-4 py-3 font-medium text-right">Cena netto (zł)</th>
                    <th className="px-4 py-3 font-medium text-right">Stan</th>
                    <th className="px-4 py-3 font-medium">Widoczność</th>
                    <th className="px-4 py-3 font-medium text-right">Akcje</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E242E] bg-[#0F1318]">
                  {products.map((p) => {
                    const pDraft = priceDrafts[p.id] ?? String(p.priceNetPln);
                    const sDraft = stockDrafts[p.id] ?? String(p.stockQty);
                    const dirty =
                      Number(pDraft) !== p.priceNetPln || Math.round(Number(sDraft)) !== p.stockQty;
                    return (
                      <tr key={p.id} className="hover:bg-[#141921]">
                        <td className="px-4 py-2.5 font-mono whitespace-nowrap">
                          <div className="text-[#E6EBF1]">{p.sku}</div>
                          <div className="text-[11px] text-emerald-400">{p.dppCode}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="text-[#E6EBF1] font-medium max-w-[240px] truncate">{p.name}</div>
                          <div className="text-[11px] text-[#7D8A9C]">{p.equivalentOf}</div>
                        </td>
                        <td className="px-4 py-2.5 text-[#CBD5E1] whitespace-nowrap">
                          {CATEGORY_LABELS[p.category]}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={pDraft}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                            }
                            className="w-24 text-right bg-[#0B0D10] border border-[#2B3442] rounded px-2 py-1 font-mono text-[#E6EBF1] tabular-nums"
                          />
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <input
                            type="number"
                            min="0"
                            value={sDraft}
                            onChange={(e) =>
                              setStockDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                            }
                            className="w-20 text-right bg-[#0B0D10] border border-[#2B3442] rounded px-2 py-1 font-mono text-[#E6EBF1] tabular-nums"
                          />
                          <span className="ml-1 text-[#7D8A9C]">{p.unit}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <button
                            type="button"
                            onClick={() => void quickUpdateProduct(p.id, { isActive: !p.isActive })}
                            className={`text-xs font-medium cursor-pointer ${
                              p.isActive ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                          >
                            {p.isActive ? 'Aktywny' : 'Ukryty'}
                          </button>
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {dirty && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await quickUpdateProduct(p.id, {
                                    priceNetPln: Number(pDraft),
                                    stockQty: Math.round(Number(sDraft)),
                                  });
                                  setPriceDrafts((prev) => {
                                    const copy = { ...prev };
                                    delete copy[p.id];
                                    return copy;
                                  });
                                  setStockDrafts((prev) => {
                                    const copy = { ...prev };
                                    delete copy[p.id];
                                    return copy;
                                  });
                                }}
                                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-medium cursor-pointer"
                              >
                                Zapisz
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setEditingProduct(p)}
                              aria-label={`Edytuj ${p.sku}`}
                              className="p-1.5 bg-[#181D25] hover:bg-[#222935] border border-[#2B3442] text-[#CBD5E1] rounded cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteProduct(p.id)}
                              aria-label={`Usuń ${p.sku}`}
                              className="p-1.5 bg-[#181D25] hover:bg-red-950/60 border border-[#2B3442] text-red-400 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'orders' && (
          <div className="space-y-4">
            <div>
              <h1 className="text-xl font-semibold text-[#E6EBF1]">Zamówienia i transakcje ({orders.length})</h1>
              <p className="text-xs text-[#94A0B2] mt-0.5">
                Przypisuj mobilne jednostki produkcyjne i aktualizuj statusy realizacji zamówień B2B oraz klientów.
              </p>
            </div>

            <div className="overflow-x-auto border border-[#252C37] rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-[#12161C] text-[#94A0B2] text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium">Nr / Data</th>
                    <th className="px-4 py-3 font-medium">Klient / Firma</th>
                    <th className="px-4 py-3 font-medium">Dostawa</th>
                    <th className="px-4 py-3 font-medium text-right">Brutto PLN</th>
                    <th className="px-4 py-3 font-medium">Jednostka</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E242E] bg-[#0F1318]">
                  {orders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-[#141921]">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono font-semibold text-[#E6EBF1]">{ord.orderNumber}</div>
                        <div className="text-[11px] text-[#7D8A9C] font-mono tabular-nums">
                          {formatTimestamp(ord.createdAt, ord.createdAtIso)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-[#E6EBF1] font-medium">
                          {ord.companyName || ord.customerName}
                        </div>
                        <div className="text-[11px] text-[#7D8A9C]">
                          {ord.customerType === 'b2b' ? `B2B · NIP ${ord.nip}` : 'Indywidualny'} · {ord.customerEmail}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#CBD5E1]">
                        <div>{ord.deliveryCity}</div>
                        <div className="text-[11px] text-[#7D8A9C]">{ord.deliveryAddress}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        <div className="text-[#E6EBF1] font-semibold">{formatPln(ord.totalGrossPln)}</div>
                        <div className="text-[11px] text-[#7D8A9C]">
                          {ord.items.length} poz. · {formatNumber(ord.totalWeightKg, 0)} kg
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={ord.assignedUnitCode}
                          onChange={(e) =>
                            void updateOrderStatus(ord.id, ord.status, e.target.value)
                          }
                          className="bg-[#0B0D10] border border-[#2B3442] rounded px-2 py-1 text-xs font-mono text-[#E6EBF1]"
                        >
                          <option value="">Nie przypisano</option>
                          {fleetUnits.map((u) => (
                            <option key={u.id} value={u.code}>
                              {u.code} ({u.city})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={ord.status}
                          onChange={(e) =>
                            void updateOrderStatus(ord.id, e.target.value as OrderStatus, ord.assignedUnitCode)
                          }
                          className="bg-[#0B0D10] border border-[#2B3442] rounded px-2 py-1 text-xs text-[#E6EBF1]"
                        >
                          {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {ORDER_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'users' && (
          <div className="space-y-4">
            <div>
              <h1 className="text-xl font-semibold text-[#E6EBF1]">Użytkownicy i role RBAC</h1>
              <p className="text-xs text-[#94A0B2] mt-0.5">
                Nadawanie uprawnień Administratora automatycznie synchronizuje zaufany rejestr bezpieczeństwa Firestore.
              </p>
            </div>

            <div className="overflow-x-auto border border-[#252C37] rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-[#12161C] text-[#94A0B2] text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium">Użytkownik</th>
                    <th className="px-4 py-3 font-medium">Firma / NIP</th>
                    <th className="px-4 py-3 font-medium">Rola</th>
                    <th className="px-4 py-3 font-medium">Status konta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E242E] bg-[#0F1318]">
                  {usersList.map((u) => {
                    const isSelf = Boolean(user && u.uid === user.uid);
                    return (
                      <tr key={u.id}>
                        <td className="px-4 py-3">
                          <div className="text-[#E6EBF1] font-medium">{u.displayName}</div>
                          <div className="text-[11px] text-[#7D8A9C] font-mono">{u.email}</div>
                        </td>
                        <td className="px-4 py-3 text-[#CBD5E1]">
                          <div>{u.companyName || '—'}</div>
                          {u.nip && <div className="text-[11px] text-[#7D8A9C] font-mono">NIP {u.nip}</div>}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            disabled={isSelf}
                            value={u.role}
                            onChange={(e) =>
                              void updateUserRoleAndStatus(u, e.target.value as UserRole, u.status)
                            }
                            className="bg-[#0B0D10] border border-[#2B3442] disabled:opacity-50 rounded px-2.5 py-1 text-xs text-[#E6EBF1]"
                          >
                            <option value="client">Klient</option>
                            <option value="admin">Administrator</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            disabled={isSelf}
                            value={u.status}
                            onChange={(e) =>
                              void updateUserRoleAndStatus(
                                u,
                                u.role,
                                e.target.value as 'active' | 'suspended',
                              )
                            }
                            className="bg-[#0B0D10] border border-[#2B3442] disabled:opacity-50 rounded px-2.5 py-1 text-xs text-[#E6EBF1]"
                          >
                            <option value="active">Aktywne</option>
                            <option value="suspended">Zawieszone</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'api' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-semibold text-[#E6EBF1]">Zewnętrzne źródła danych i API</h1>
                <p className="text-xs text-[#94A0B2] mt-0.5">
                  Podłącz REST API dla telemetrii EMS, harmonogramów zmian i statusów prac. Do czasu wdrożenia endpointu używaj trybu Demo/Mock.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowConnForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Nowy konektor
              </button>
            </div>

            {showConnForm && (
              <form
                onSubmit={handleCreateConnector}
                className="bg-[#12161C] border border-[#2B3442] rounded-lg p-5 space-y-3 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 text-[#94A0B2]">
                    <span>Nazwa źródła *</span>
                    <input
                      required
                      value={connName}
                      onChange={(e) => setConnName(e.target.value)}
                      placeholder="np. Bramka IoT Ford F-150 / EMS"
                      className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
                    />
                  </label>
                  <label className="space-y-1 text-[#94A0B2]">
                    <span>Typ danych</span>
                    <select
                      value={connType}
                      onChange={(e) => setConnType(e.target.value as ConnectorSourceType)}
                      className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
                    >
                      {(Object.keys(CONNECTOR_TYPE_LABELS) as ConnectorSourceType[]).map((t) => (
                        <option key={t} value={t}>
                          {CONNECTOR_TYPE_LABELS[t]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="space-y-1 block text-[#94A0B2]">
                  <span>URL endpointu JSON</span>
                  <input
                    required
                    value={connUrl}
                    onChange={(e) => setConnUrl(e.target.value)}
                    placeholder="https://api.example.com/v1/telemetry"
                    className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 font-mono text-[#E6EBF1]"
                  />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1 text-[#94A0B2]">
                    <span>Tryb pracy</span>
                    <select
                      value={connMode}
                      onChange={(e) => setConnMode(e.target.value as ConnectorMode)}
                      className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
                    >
                      <option value="demo">Demo / Mock</option>
                      <option value="live">Live REST API</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-[#94A0B2]">
                    <span>Autoryzacja (klucze po stronie serwera)</span>
                    <select
                      value={connAuth}
                      onChange={(e) => setConnAuth(e.target.value as ConnectorAuthType)}
                      className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
                    >
                      <option value="none">Brak (publiczny JSON)</option>
                      <option value="bearer_proxy">Bearer token (serwer proxy)</option>
                      <option value="api_key_proxy">Nagłówek API (serwer proxy)</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-[#94A0B2]">
                    <span>Interwał (sek.)</span>
                    <input
                      type="number"
                      min="5"
                      max="86400"
                      value={connInterval}
                      onChange={(e) => setConnInterval(Number(e.target.value))}
                      className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 font-mono text-[#E6EBF1]"
                    />
                  </label>
                </div>
                {connAuth !== 'none' && (
                  <label className="space-y-1 block text-[#94A0B2]">
                    <span>Nazwa nagłówka proxy (sekret zapisywany wyłącznie w zmiennych środowiskowych serwera)</span>
                    <input
                      value={connHeader}
                      onChange={(e) => setConnHeader(e.target.value)}
                      className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 font-mono text-[#E6EBF1]"
                    />
                  </label>
                )}
                <label className="space-y-1 block text-[#94A0B2]">
                  <span>Mapowanie pól JSON</span>
                  <input
                    value={connNotes}
                    onChange={(e) => setConnNotes(e.target.value)}
                    placeholder="code, lat, lng, batteryEvPct, batteryLifepo4Pct, solarOutputKw..."
                    className="w-full bg-[#0B0D10] border border-[#2B3442] rounded px-3 py-2 text-[#E6EBF1]"
                  />
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowConnForm(false)}
                    className="px-3.5 py-1.5 bg-[#181D25] border border-[#2B3442] text-[#CBD5E1] rounded cursor-pointer"
                  >
                    Anuluj
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded cursor-pointer"
                  >
                    Zapisz konektor
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {apiConnectors.map((conn: ApiConnector) => (
                <article
                  key={conn.id}
                  className="bg-[#12161C] border border-[#252C37] rounded-lg p-5 space-y-3 text-xs"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[#94A0B2]">
                        <span className="text-sm font-semibold text-[#E6EBF1]">{conn.name}</span>
                        <span aria-hidden="true">·</span>
                        <span>{CONNECTOR_TYPE_LABELS[conn.sourceType]}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            conn.mode === 'live' ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'
                          }
                        >
                          {conn.mode === 'live' ? 'Live API' : 'Demo / Mock'}
                        </span>
                      </div>
                      <div className="font-mono text-[#7D8A9C] truncate mt-1">{conn.endpointUrl}</div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={conn.mode}
                        onChange={(e) => {
                          const { id, createdAt: _c, updatedAt: _u, ...rest } = conn;
                          void saveConnector({ ...rest, mode: e.target.value as ConnectorMode }, id);
                        }}
                        className="bg-[#0B0D10] border border-[#2B3442] rounded px-2.5 py-1.5 text-xs text-[#E6EBF1]"
                      >
                        <option value="demo">Tryb Demo</option>
                        <option value="live">Tryb Live</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void syncConnectorNow(conn.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#181D25] hover:bg-[#222935] text-[#E6EBF1] border border-[#2B3442] rounded cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Testuj / Sync
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteConnector(conn.id)}
                        aria-label={`Usuń konektor ${conn.name}`}
                        className="p-1.5 bg-[#181D25] hover:bg-red-950/60 border border-[#2B3442] text-red-400 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#1F2631] text-[11px]">
                    <span
                      className={
                        conn.lastSyncStatus === 'ok'
                          ? 'text-emerald-400'
                          : conn.lastSyncStatus === 'error'
                            ? 'text-red-400'
                            : 'text-[#94A0B2]'
                      }
                    >
                      {conn.lastSyncMessage}
                    </span>
                    <span className="font-mono tabular-nums text-[#667387]">
                      Co {conn.pollIntervalSec}s · Ostatnio: {formatTimestamp(conn.lastSyncIso)}
                    </span>
                  </div>
                  {conn.mappingNotes && (
                    <div className="text-[11px] text-[#667387] font-mono">{conn.mappingNotes}</div>
                  )}
                </article>
              ))}
            </div>
          </div>
        )}

        {section === 'logs' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-semibold text-[#E6EBF1]">Logi operacyjne i audyt</h1>
                <p className="text-xs text-[#94A0B2] mt-0.5">
                  Rejestr operacji floty, zatwierdzeń prac, edycji Marketplace, zamówień i synchronizacji API.
                </p>
              </div>
              <select
                value={logFilter}
                onChange={(e) => setLogFilter(e.target.value as 'all' | LogCategory)}
                className="bg-[#12161C] border border-[#252C37] rounded-md px-3 py-2 text-xs text-[#E6EBF1]"
              >
                <option value="all">Wszystkie kategorie</option>
                <option value="fleet">Flota</option>
                <option value="verification">Weryfikacje prac</option>
                <option value="marketplace">Marketplace</option>
                <option value="order">Zamówienia</option>
                <option value="user">Użytkownicy</option>
                <option value="api">API / Telemetria</option>
              </select>
            </div>

            <div className="overflow-x-auto border border-[#252C37] rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-[#12161C] text-[#94A0B2] text-left">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Czas</th>
                    <th className="px-4 py-2.5 font-medium">Kategoria</th>
                    <th className="px-4 py-2.5 font-medium">Zdarzenie</th>
                    <th className="px-4 py-2.5 font-medium">Użytkownik</th>
                    <th className="px-4 py-2.5 font-medium">Szczegóły</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E242E] bg-[#0F1318]">
                  {filteredLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-[#7D8A9C] whitespace-nowrap">
                        {formatTimestamp(l.createdAt, l.createdAtIso)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#94A0B2]">{l.category}</td>
                      <td className="px-4 py-2.5 text-[#E6EBF1] font-medium">{l.action}</td>
                      <td className="px-4 py-2.5 font-mono text-[#94A0B2] whitespace-nowrap">
                        {l.actorEmail}
                      </td>
                      <td className="px-4 py-2.5 text-[#7D8A9C] max-w-xs truncate">{l.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {(creatingUnit || editingUnit) && (
        <FleetUnitFormModal
          initial={editingUnit}
          onClose={() => {
            setCreatingUnit(false);
            setEditingUnit(null);
          }}
          onSave={saveFleetUnit}
        />
      )}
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
