import { useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { CustomerType, Order } from '../../types';
import { formatNumber, formatPln } from '../../utils/format';
import { SafeImage } from '../SafeImage';

interface CartDrawerProps {
  onGoToOrders: () => void;
}

export function CartDrawer({ onGoToOrders }: CartDrawerProps) {
  const {
    cart,
    cartOpen,
    setCartOpen,
    products,
    updateCartQty,
    removeFromCart,
    clearCart,
    placeOrder,
    user,
    profile,
  } = useApp();

  const [customerType, setCustomerType] = useState<CustomerType>('b2b');
  const [step, setStep] = useState<'cart' | 'checkout' | 'done'>('cart');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const [customerName, setCustomerName] = useState(profile?.displayName || user?.displayName || '');
  const [customerEmail, setCustomerEmail] = useState(profile?.email || user?.email || '');
  const [companyName, setCompanyName] = useState(profile?.companyName || '');
  const [nip, setNip] = useState(profile?.nip || '');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryCity, setDeliveryCity] = useState('');
  const [deliveryPostal, setDeliveryPostal] = useState('');
  const [notes, setNotes] = useState('');

  const lines = useMemo(() => {
    return cart
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return null;
        const lineNet = product.priceNetPln * item.qty;
        const qualifiesB2B = customerType === 'b2b' && item.qty >= product.minOrderB2B;
        const discount = qualifiesB2B ? lineNet * (product.b2bDiscountPct / 100) : 0;
        const pallets = Math.ceil(item.qty / Math.max(1, product.unitsPerPallet));
        return {
          item,
          product,
          lineNet,
          qualifiesB2B,
          discount,
          pallets,
          weightKg: product.weightKg * item.qty,
          co2Kg: product.co2SavedKgPerUnit * item.qty,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, products, customerType]);

  const totals = useMemo(() => {
    const subtotalNet = lines.reduce((a, l) => a + l.lineNet, 0);
    const discountPln = lines.reduce((a, l) => a + l.discount, 0);
    const netAfter = Math.max(0, subtotalNet - discountPln);
    const vatPln = netAfter * 0.23;
    const totalGross = netAfter + vatPln;
    const totalWeight = lines.reduce((a, l) => a + l.weightKg, 0);
    const totalPallets = lines.reduce((a, l) => a + l.pallets, 0);
    const totalCo2 = lines.reduce((a, l) => a + l.co2Kg, 0);
    return { subtotalNet, discountPln, netAfter, vatPln, totalGross, totalWeight, totalPallets, totalCo2 };
  }, [lines]);

  if (!cartOpen) return null;

  const handleClose = () => {
    setCartOpen(false);
    if (step === 'done') {
      setStep('cart');
      setConfirmedOrder(null);
    }
  };

  const handleOpenCheckout = () => {
    if (!customerName && (profile?.displayName || user?.displayName)) {
      setCustomerName(profile?.displayName || user?.displayName || '');
    }
    if (!customerEmail && (profile?.email || user?.email)) {
      setCustomerEmail(profile?.email || user?.email || '');
    }
    if (!companyName && profile?.companyName) setCompanyName(profile.companyName);
    if (!nip && profile?.nip) setNip(profile.nip);
    setErrorMsg('');
    setStep('checkout');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (customerType === 'b2b' && (!companyName.trim() || !nip.trim())) {
      setErrorMsg('Dla zamówienia B2B podaj nazwę firmy oraz numer NIP.');
      return;
    }
    setSubmitting(true);
    try {
      const order = await placeOrder({
        customerType,
        customerName,
        customerEmail,
        companyName,
        nip,
        deliveryAddress,
        deliveryCity,
        deliveryPostal,
        notes,
      });
      setConfirmedOrder(order);
      setStep('done');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Nie udało się złożyć zamówienia.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Koszyk zakupowy Marketplace"
      className="fixed inset-0 z-50 bg-black/70 flex justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="w-full max-w-lg bg-[#12161C] border-l border-[#252C37] h-full flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#252C37] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#E6EBF1]">
              {step === 'cart'
                ? `Koszyk (${lines.length})`
                : step === 'checkout'
                  ? 'Finalizacja zamówienia'
                  : 'Zamówienie przyjęte'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {step === 'cart' && lines.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="text-xs text-[#94A0B2] hover:text-red-400 transition-colors cursor-pointer"
              >
                Wyczyść
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Zamknij koszyk"
              className="p-1.5 text-[#94A0B2] hover:text-[#E6EBF1] hover:bg-[#1C222C] rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {step === 'done' && confirmedOrder ? (
            <div className="py-8 space-y-5">
              <div className="flex items-center gap-3 text-emerald-400">
                <CheckCircle2 className="w-7 h-7 shrink-0" />
                <div>
                  <h3 className="text-lg font-semibold text-[#E6EBF1]">
                    Zamówienie {confirmedOrder.orderNumber}
                  </h3>
                  <p className="text-xs text-[#94A0B2]">
                    Status: Nowe — przekazane do weryfikacji logistyki MTC Grupa.
                  </p>
                </div>
              </div>
              <div className="border-y border-[#252C37] divide-y divide-[#252C37] text-xs">
                <div className="flex justify-between py-2.5">
                  <span className="text-[#94A0B2]">Odbiorca</span>
                  <span className="text-[#E6EBF1] font-medium">
                    {confirmedOrder.companyName || confirmedOrder.customerName}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-[#94A0B2]">Dostawa</span>
                  <span className="text-[#E6EBF1]">
                    {confirmedOrder.deliveryAddress}, {confirmedOrder.deliveryPostal} {confirmedOrder.deliveryCity}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-[#94A0B2]">Masa / Redukcja CO₂</span>
                  <span className="font-mono text-[#E6EBF1] tabular-nums">
                    {formatNumber(confirmedOrder.totalWeightKg, 0)} kg · -{formatNumber(confirmedOrder.totalCo2SavedKg, 1)} kg CO₂e
                  </span>
                </div>
                <div className="flex justify-between py-2.5 text-sm font-semibold">
                  <span className="text-[#E6EBF1]">Kwota brutto</span>
                  <span className="font-mono text-emerald-400 tabular-nums">
                    {formatPln(confirmedOrder.totalGrossPln)}
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onGoToOrders();
                  }}
                  className="w-full py-2.5 px-4 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md transition-colors cursor-pointer"
                >
                  Śledź status w historii zamówień
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full py-2.5 px-4 text-xs font-medium bg-[#181D25] hover:bg-[#222935] text-[#E6EBF1] border border-[#2B3442] rounded-md cursor-pointer"
                >
                  Wróć do Marketplace
                </button>
              </div>
            </div>
          ) : lines.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="w-8 h-8 text-[#465264] mx-auto" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#E6EBF1]">Twój koszyk jest pusty</h3>
              <p className="text-xs text-[#94A0B2] max-w-xs mx-auto leading-relaxed">
                Dodaj płyty budowlane, kostkę drenażową, prefabrykaty modułowe lub zestawy montażowe z paszportem DPP.
              </p>
            </div>
          ) : step === 'cart' ? (
            <div className="space-y-4">
              {/* Customer mode switch */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#0B0D10] border border-[#252C37] rounded-md text-xs">
                <button
                  type="button"
                  onClick={() => setCustomerType('b2b')}
                  className={`py-2 rounded font-medium transition-colors cursor-pointer ${
                    customerType === 'b2b' ? 'bg-[#222A36] text-[#E6EBF1]' : 'text-[#94A0B2]'
                  }`}
                >
                  Zamówienie B2B (rabaty)
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerType('client')}
                  className={`py-2 rounded font-medium transition-colors cursor-pointer ${
                    customerType === 'client' ? 'bg-[#222A36] text-[#E6EBF1]' : 'text-[#94A0B2]'
                  }`}
                >
                  Klient indywidualny
                </button>
              </div>

              <div className="divide-y divide-[#252C37]">
                {lines.map(({ item, product, lineNet, qualifiesB2B, discount }) => (
                  <div key={product.id} className="py-4 flex gap-3.5">
                    <div className="w-20 h-16 rounded overflow-hidden bg-[#0B0D10] border border-[#252C37] shrink-0">
                      <SafeImage src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#E6EBF1] truncate">{product.name}</div>
                          <div className="text-[11px] text-[#7D8A9C] font-mono tabular-nums">
                            {product.sku} · {formatPln(product.priceNetPln)} / {product.unit}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(product.id)}
                          aria-label={`Usuń ${product.name}`}
                          className="p-1 text-[#667387] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center">
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, item.qty - 1)}
                            aria-label="Zmniejsz ilość"
                            className="p-1.5 bg-[#181D25] border border-[#2B3442] rounded-l text-[#E6EBF1] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            value={item.qty}
                            onChange={(e) => updateCartQty(product.id, Math.max(1, Number(e.target.value) || 1))}
                            className="w-14 text-center bg-[#0B0D10] border-y border-[#2B3442] py-1 text-xs font-mono text-[#E6EBF1] tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, item.qty + 1)}
                            aria-label="Zwiększ ilość"
                            className="p-1.5 bg-[#181D25] border border-[#2B3442] rounded-r text-[#E6EBF1] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="text-right font-mono text-xs tabular-nums">
                          <div className="text-[#E6EBF1] font-semibold">{formatPln(lineNet - discount)}</div>
                          {qualifiesB2B && (
                            <div className="text-[10px] text-emerald-400">-{product.b2bDiscountPct}% B2B</div>
                          )}
                        </div>
                      </div>

                      {customerType === 'b2b' && !qualifiesB2B && (
                        <div className="text-[11px] text-[#7D8A9C]">
                          Brakuje {product.minOrderB2B - item.qty} {product.unit} do rabatu B2B (-{product.b2bDiscountPct}%).
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <form id="rge-checkout-form" onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              {!user && (
                <div className="p-3 bg-[#171D26] border border-[#2B3442] rounded-md text-[#CBD5E1] leading-relaxed">
                  Składasz zamówienie w trybie demo. Zaloguj się przez Google w górnym pasku, aby zapisać historię zamówień w chmurze Firestore.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block text-[#94A0B2]">
                  <span>Imię i nazwisko *</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-3 py-2 text-[#E6EBF1]"
                  />
                </label>
                <label className="space-y-1 block text-[#94A0B2]">
                  <span>Adres e-mail *</span>
                  <input
                    type="email"
                    required
                    maxLength={200}
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-3 py-2 text-[#E6EBF1]"
                  />
                </label>
              </div>

              {customerType === 'b2b' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 block text-[#94A0B2]">
                    <span>Nazwa firmy *</span>
                    <input
                      type="text"
                      required
                      maxLength={160}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="np. BudModuł Sp. z o.o."
                      className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-3 py-2 text-[#E6EBF1]"
                    />
                  </label>
                  <label className="space-y-1 block text-[#94A0B2]">
                    <span>NIP *</span>
                    <input
                      type="text"
                      required
                      maxLength={24}
                      value={nip}
                      onChange={(e) => setNip(e.target.value)}
                      placeholder="np. 6793184421"
                      className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-3 py-2 font-mono text-[#E6EBF1]"
                    />
                  </label>
                </div>
              )}

              <label className="space-y-1 block text-[#94A0B2]">
                <span>Adres dostawy / budowy *</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={200}
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="ul. Przemysłowa 12, Brama B"
                  className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-3 py-2 text-[#E6EBF1]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 block text-[#94A0B2]">
                  <span>Kod pocztowy *</span>
                  <input
                    type="text"
                    required
                    maxLength={16}
                    value={deliveryPostal}
                    onChange={(e) => setDeliveryPostal(e.target.value)}
                    placeholder="00-001"
                    className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-3 py-2 font-mono text-[#E6EBF1]"
                  />
                </label>
                <label className="space-y-1 block text-[#94A0B2]">
                  <span>Miasto *</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={deliveryCity}
                    onChange={(e) => setDeliveryCity(e.target.value)}
                    placeholder="Warszawa"
                    className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-3 py-2 text-[#E6EBF1]"
                  />
                </label>
              </div>

              <label className="space-y-1 block text-[#94A0B2]">
                <span>Uwagi logistyczne / dokumentacja DPP</span>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Awizacja dostawy, rozładunek HDS, wymagane karty DPP..."
                  className="w-full bg-[#0B0D10] border border-[#2B3442] rounded-md px-3 py-2 text-[#E6EBF1]"
                />
              </label>

              {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}
            </form>
          )}
        </div>

        {/* Sticky summary footer */}
        {step !== 'done' && lines.length > 0 && (
          <div className="px-5 py-4 border-t border-[#252C37] bg-[#0E1217] space-y-3">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#94A0B2]">
                <span>Wartość netto</span>
                <span className="font-mono text-[#E6EBF1] tabular-nums">{formatPln(totals.subtotalNet)}</span>
              </div>
              {totals.discountPln > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Rabat B2B</span>
                  <span className="font-mono tabular-nums">-{formatPln(totals.discountPln)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#94A0B2]">
                <span>VAT 23%</span>
                <span className="font-mono text-[#E6EBF1] tabular-nums">{formatPln(totals.vatPln)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#252C37] text-sm font-semibold text-[#E6EBF1]">
                <span>Razem brutto</span>
                <span className="font-mono tabular-nums">{formatPln(totals.totalGross)}</span>
              </div>
              <div className="flex justify-between text-[11px] text-[#7D8A9C] font-mono tabular-nums">
                <span>
                  {totals.totalPallets} pal. · {formatNumber(totals.totalWeight, 0)} kg
                </span>
                <span className="text-emerald-400">-{formatNumber(totals.totalCo2, 1)} kg CO₂e</span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={handleOpenCheckout}
                className="w-full py-2.5 px-4 text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md transition-colors cursor-pointer"
              >
                Przejdź do zamówienia
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="px-4 py-2.5 text-xs font-medium bg-[#181D25] hover:bg-[#222935] text-[#CBD5E1] border border-[#2B3442] rounded-md cursor-pointer"
                >
                  Wstecz
                </button>
                <button
                  type="submit"
                  form="rge-checkout-form"
                  disabled={submitting}
                  className="flex-1 py-2.5 px-4 text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-md transition-colors cursor-pointer"
                >
                  {submitting ? 'Zapisywanie...' : 'Potwierdź i złóż zamówienie'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
