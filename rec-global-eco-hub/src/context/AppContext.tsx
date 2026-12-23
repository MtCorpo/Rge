import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  SEED_CONNECTORS,
  SEED_DEMO_LOGS,
  SEED_DEMO_ORDERS,
  SEED_DEMO_USERS,
  SEED_FLEET_UNITS,
  SEED_PRODUCTS,
  SEED_WORK_REPORTS,
} from '../data/seedData';
import type {
  ApiConnector,
  CartItem,
  CustomerType,
  FleetStatus,
  FleetUnit,
  LogCategory,
  OperationalLog,
  Order,
  OrderLineItem,
  OrderStatus,
  Product,
  UserProfile,
  UserRole,
  WorkReport,
  WorkReportStatus,
  WorkReportType,
} from '../types';
import { clampNum, sanitizeId } from '../utils/format';

export interface ToastNotice {
  id: string;
  tone: 'success' | 'info' | 'error';
  message: string;
}

interface AppContextValue {
  // Auth & Role
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  effectiveRole: UserRole;
  isRealAdmin: boolean;
  previewRole: UserRole | null;
  setPreviewRole: (role: UserRole | null) => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  authBusy: boolean;
  hasEntered: boolean;
  enterAsGuest: () => void;
  exitToLogin: () => void;
  lang: 'pl' | 'en';
  toggleLang: () => void;

  // Data source mode
  usingFirestore: boolean;
  dbSeeded: boolean;
  seedFirestoreData: () => Promise<void>;
  seedingBusy: boolean;

  // Collections
  fleetUnits: FleetUnit[];
  products: Product[];
  orders: Order[];
  workReports: WorkReport[];
  apiConnectors: ApiConnector[];
  usersList: UserProfile[];
  logs: OperationalLog[];

  // Cart
  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (productId: string, qty?: number) => void;
  updateCartQty: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  cartCount: number;

  // Mutations
  saveFleetUnit: (unit: Omit<FleetUnit, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  updateUnitShiftAndStatus: (
    unitId: string,
    patch: Partial<Pick<FleetUnit, 'status' | 'shiftMode' | 'shiftProgress' | 'workStage' | 'processedKgShift' | 'producedUnitsShift' | 'visibility'>>,
  ) => Promise<void>;
  updateUnitTelemetrySnapshot: (
    unitId: string,
    snapshot: Pick<
      FleetUnit,
      'batteryEvPct' | 'batteryLifepo4Pct' | 'batteryLifepo4Kwh' | 'solarOutputKw' | 'galLoadKw' | 'emsNetKw'
    >,
  ) => Promise<void>;
  deleteFleetUnit: (unitId: string) => Promise<void>;

  submitWorkReport: (payload: {
    unitId: string;
    unitCode: string;
    reportType: WorkReportType;
    title: string;
    notes: string;
    reportedProgress: number;
    processedKg: number;
  }) => Promise<void>;
  reviewWorkReport: (reportId: string, status: WorkReportStatus, applyToUnit?: boolean) => Promise<void>;

  saveProduct: (product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  quickUpdateProduct: (
    productId: string,
    patch: Partial<Pick<Product, 'priceNetPln' | 'stockQty' | 'isActive' | 'b2bDiscountPct'>>,
  ) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;

  placeOrder: (payload: {
    customerType: CustomerType;
    customerName: string;
    customerEmail: string;
    companyName: string;
    nip: string;
    deliveryAddress: string;
    deliveryCity: string;
    deliveryPostal: string;
    notes: string;
  }) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: OrderStatus, assignedUnitCode?: string) => Promise<void>;

  saveConnector: (conn: Omit<ApiConnector, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  deleteConnector: (connectorId: string) => Promise<void>;
  syncConnectorNow: (connectorId: string) => Promise<void>;

  updateUserRoleAndStatus: (targetUser: UserProfile, role: UserRole, status: 'active' | 'suspended') => Promise<void>;
  updateOwnProfile: (patch: { displayName: string; companyName: string; nip: string; phone: string }) => Promise<void>;

  // Telemetry simulation toggle for Demo mode
  simulateTelemetryPulse: () => void;

  // Toasts
  toasts: ToastNotice[];
  pushToast: (message: string, tone?: ToastNotice['tone']) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const CART_STORAGE_KEY = 'rge_marketplace_cart_v1';

export function AppProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isRealAdmin, setIsRealAdmin] = useState(false);
  const [previewRole, setPreviewRole] = useState<UserRole | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [seedingBusy, setSeedingBusy] = useState(false);
  const [hasEntered, setHasEntered] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('rge_guest_entered') === '1';
    } catch {
      return false;
    }
  });
  const [lang, setLang] = useState<'pl' | 'en'>(() => {
    try {
      return localStorage.getItem('rge_lang') === 'en' ? 'en' : 'pl';
    } catch {
      return 'pl';
    }
  });

  // Live Firestore vs local demo state
  const [dbFleet, setDbFleet] = useState<FleetUnit[]>([]);
  const [dbProducts, setDbProducts] = useState<Product[]>([]);
  const [dbOrders, setDbOrders] = useState<Order[]>([]);
  const [dbReports, setDbReports] = useState<WorkReport[]>([]);
  const [dbConnectors, setDbConnectors] = useState<ApiConnector[]>([]);
  const [dbUsers, setDbUsers] = useState<UserProfile[]>([]);
  const [dbLogs, setDbLogs] = useState<OperationalLog[]>([]);

  const [demoFleet, setDemoFleet] = useState<FleetUnit[]>(SEED_FLEET_UNITS);
  const [demoProducts, setDemoProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [demoOrders, setDemoOrders] = useState<Order[]>(SEED_DEMO_ORDERS);
  const [demoReports, setDemoReports] = useState<WorkReport[]>(SEED_WORK_REPORTS);
  const [demoConnectors, setDemoConnectors] = useState<ApiConnector[]>(SEED_CONNECTORS);
  const [demoUsers, setDemoUsers] = useState<UserProfile[]>(SEED_DEMO_USERS);
  const [demoLogs, setDemoLogs] = useState<OperationalLog[]>(SEED_DEMO_LOGS);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as CartItem[];
      return Array.isArray(parsed) ? parsed.filter((i) => i.productId && i.qty > 0) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const pushToast = useCallback((message: string, tone: ToastNotice['tone'] = 'info') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors in sandboxed iframes
    }
  }, [cart]);

  // Auth listener & profile hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setProfile(null);
        setIsRealAdmin(false);
        setAuthReady(true);
        return;
      }
      setHasEntered(true);

      try {
        const isBootstrapped =
          firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
          firebaseUser.emailVerified;

        let hasAdminDoc = false;
        try {
          const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
          hasAdminDoc = adminSnap.exists();
        } catch {
          hasAdminDoc = false;
        }

        const adminFlag = isBootstrapped || hasAdminDoc;
        setIsRealAdmin(adminFlag);

        const userRef = doc(db, 'users', firebaseUser.uid);
        let userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          const initialRole: UserRole = adminFlag ? 'admin' : 'client';
          const newProfile = {
            uid: firebaseUser.uid,
            displayName: (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Użytkownik').slice(0, 120),
            email: (firebaseUser.email || '').slice(0, 200),
            companyName: '',
            nip: '',
            phone: '',
            role: initialRole,
            status: 'active' as const,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newProfile);
          if (isBootstrapped && !hasAdminDoc) {
            await setDoc(doc(db, 'admins', firebaseUser.uid), {
              uid: firebaseUser.uid,
              email: newProfile.email,
              grantedBy: 'bootstrap',
              createdAt: serverTimestamp(),
            });
          }
          userSnap = await getDoc(userRef);
        }

        if (userSnap.exists()) {
          const data = userSnap.data() as Omit<UserProfile, 'id'>;
          setProfile({ id: userSnap.id, ...data, role: adminFlag ? 'admin' : data.role });
        }
      } catch (err) {
        console.error('Auth profile sync error:', err);
        setProfile({
          id: firebaseUser.uid,
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName || 'Użytkownik',
          email: firebaseUser.email || '',
          role:
            firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
            firebaseUser.emailVerified
              ? 'admin'
              : 'client',
          status: 'active',
        });
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  // Load public catalog & fleet once on startup (one-time getDocs, strictly scoped to match security rules)
  useEffect(() => {
    let active = true;
    async function loadPublic() {
      try {
        const [fleetSnap, prodSnap] = await Promise.all([
          getDocs(query(collection(db, 'fleetUnits'), where('visibility', '==', 'public'), limit(30))),
          getDocs(query(collection(db, 'products'), where('isActive', '==', true), limit(50))),
        ]);
        if (!active) return;
        if (!fleetSnap.empty) {
          setDbFleet(fleetSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FleetUnit, 'id'>) })));
        }
        if (!prodSnap.empty) {
          setDbProducts(prodSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
        }
      } catch {
        // Fallback to demo state gracefully when Firestore has not been seeded yet or rules block
      }
    }
    void loadPublic();
    return () => {
      active = false;
    };
  }, []);

  // Authenticated realtime Firestore listeners (bounded with limit, cleaned up on unmount)
  const uid = user?.uid ?? '';
  useEffect(() => {
    if (!authReady || !uid) {
      setDbOrders([]);
      setDbReports([]);
      setDbConnectors([]);
      setDbUsers([]);
      setDbLogs([]);
      return;
    }

    const unsubs: Array<() => void> = [];

    const fleetQ = isRealAdmin
      ? query(collection(db, 'fleetUnits'), limit(50))
      : query(collection(db, 'fleetUnits'), where('visibility', 'in', ['public', 'client']), limit(50));
    unsubs.push(
      onSnapshot(
        fleetQ,
        (snap) => setDbFleet(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FleetUnit, 'id'>) }))),
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'fleetUnits');
          } catch {
            // surfaced in console JSON per skill contract
          }
        },
      ),
    );

    const prodQ = isRealAdmin
      ? query(collection(db, 'products'), limit(80))
      : query(collection(db, 'products'), where('isActive', '==', true), limit(80));
    unsubs.push(
      onSnapshot(
        prodQ,
        (snap) => setDbProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))),
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'products');
          } catch {
            // logged
          }
        },
      ),
    );

    const ordersQ = isRealAdmin
      ? query(collection(db, 'orders'), limit(60))
      : query(collection(db, 'orders'), where('userId', '==', uid), limit(60));
    unsubs.push(
      onSnapshot(
        ordersQ,
        (snap) => setDbOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))),
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'orders');
          } catch {
            // logged
          }
        },
      ),
    );

    const reportsQ = isRealAdmin
      ? query(collection(db, 'workReports'), limit(60))
      : query(collection(db, 'workReports'), where('authorId', '==', uid), limit(60));
    unsubs.push(
      onSnapshot(
        reportsQ,
        (snap) => setDbReports(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkReport, 'id'>) }))),
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'workReports');
          } catch {
            // logged
          }
        },
      ),
    );

    if (isRealAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'apiConnectors'), limit(30)),
          (snap) => setDbConnectors(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ApiConnector, 'id'>) }))),
          (err) => {
            try {
              handleFirestoreError(err, OperationType.LIST, 'apiConnectors');
            } catch {
              // logged
            }
          },
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(60)),
          (snap) => setDbUsers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserProfile, 'id'>) }))),
          (err) => {
            try {
              handleFirestoreError(err, OperationType.LIST, 'users');
            } catch {
              // logged
            }
          },
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'operationalLogs'), limit(80)),
          (snap) => setDbLogs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OperationalLog, 'id'>) }))),
          (err) => {
            try {
              handleFirestoreError(err, OperationType.LIST, 'operationalLogs');
            } catch {
              // logged
            }
          },
        ),
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, uid, isRealAdmin]);

  const dbSeeded = dbFleet.length > 0 || dbProducts.length > 0;
  const usingFirestore = Boolean(user && dbSeeded);

  // Effective role for UI navigation:
  // - Signed-in Admin can preview Client view via previewRole
  // - Signed-out visitor defaults to 'client' view, or can preview 'admin' demo sandbox clearly marked as podgląd demo (writes stay local until Google sign-in as admin)
  const effectiveRole: UserRole = useMemo(() => {
    if (user) {
      if (isRealAdmin) return previewRole ?? 'admin';
      return 'client';
    }
    return previewRole ?? 'client';
  }, [user, isRealAdmin, previewRole]);

  const fleetUnits = dbFleet.length > 0 ? dbFleet : demoFleet;
  const products = dbProducts.length > 0 ? dbProducts : demoProducts;
  const orders = user ? dbOrders : demoOrders;
  const workReports = user && dbSeeded ? dbReports : demoReports;
  const apiConnectors = isRealAdmin && dbConnectors.length > 0 ? dbConnectors : demoConnectors;
  const usersList = isRealAdmin && dbUsers.length > 0 ? dbUsers : demoUsers;
  const logs = isRealAdmin && dbLogs.length > 0 ? dbLogs : demoLogs;

  const appendLog = useCallback(
    async (category: LogCategory, action: string, targetId: string, details: string) => {
      const nowIso = new Date().toISOString();
      if (user && user.emailVerified) {
        const logId = sanitizeId(`log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
        try {
          await setDoc(doc(db, 'operationalLogs', logId), {
            actorId: user.uid,
            actorEmail: (user.email || '').slice(0, 200),
            actorRole: isRealAdmin ? 'admin' : 'client',
            category,
            action: action.slice(0, 120),
            targetId: targetId.slice(0, 128),
            details: details.slice(0, 400),
            createdAt: serverTimestamp(),
          });
          return;
        } catch (err) {
          console.error('Log write error:', err);
        }
      }
      setDemoLogs((prev) => [
        {
          id: `log-local-${Date.now()}`,
          actorId: user?.uid || 'demo-user',
          actorEmail: user?.email || (effectiveRole === 'admin' ? 'podglad-admin@demo.local' : 'klient@demo.local'),
          actorRole: effectiveRole,
          category,
          action,
          targetId,
          details,
          createdAtIso: nowIso,
        },
        ...prev,
      ]);
    },
    [user, isRealAdmin, effectiveRole],
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      setPreviewRole(null);
      setHasEntered(true);
      pushToast(`Zalogowano jako ${res.user.displayName || res.user.email}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Nie udało się zalogować przez Google.';
      if (!msg.includes('popup-closed-by-user')) {
        pushToast('Błąd logowania Google. Spróbuj ponownie.', 'error');
      }
    } finally {
      setAuthBusy(false);
    }
  }, [pushToast]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setPreviewRole(null);
    setHasEntered(false);
    try {
      sessionStorage.removeItem('rge_guest_entered');
    } catch {
      // ignore
    }
    pushToast('Wylogowano z konta.', 'info');
  }, [pushToast]);

  const enterAsGuest = useCallback(() => {
    setHasEntered(true);
    try {
      sessionStorage.setItem('rge_guest_entered', '1');
    } catch {
      // ignore
    }
  }, []);

  const exitToLogin = useCallback(() => {
    setHasEntered(false);
    try {
      sessionStorage.removeItem('rge_guest_entered');
    } catch {
      // ignore
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang((prev) => {
      const next = prev === 'pl' ? 'en' : 'pl';
      try {
        localStorage.setItem('rge_lang', next);
      } catch {
        // ignore
      }
      pushToast(next === 'pl' ? 'Język: Polski (PL)' : 'Language: English (EN)', 'info');
      return next;
    });
  }, [pushToast]);

  // Explicit admin action to seed starter catalog, fleet, and connectors into Firestore
  const seedFirestoreData = useCallback(async () => {
    if (!user || !isRealAdmin) {
      pushToast('Zaloguj się jako administrator, aby zainicjalizować bazę Firestore.', 'error');
      return;
    }
    setSeedingBusy(true);
    try {
      const batch = writeBatch(db);
      for (const unit of SEED_FLEET_UNITS) {
        const { id, ...rest } = unit;
        batch.set(doc(db, 'fleetUnits', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const product of SEED_PRODUCTS) {
        const { id, ...rest } = product;
        batch.set(doc(db, 'products', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const conn of SEED_CONNECTORS) {
        const { id, ...rest } = conn;
        batch.set(doc(db, 'apiConnectors', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();

      // Add initial operational log
      await appendLog(
        'fleet',
        'Zainicjalizowano bazę danych Firestore',
        'seed-v1',
        `Załadowano ${SEED_FLEET_UNITS.length} jednostek, ${SEED_PRODUCTS.length} produktów DPP oraz ${SEED_CONNECTORS.length} konektorów API.`,
      );
      pushToast('Baza Firestore została zasilona danymi startowymi.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'batch-seed');
    } finally {
      setSeedingBusy(false);
    }
  }, [user, isRealAdmin, appendLog, pushToast]);

  // Cart actions
  const addToCart = useCallback(
    (productId: string, qty = 1) => {
      const safeQty = Math.max(1, Math.round(qty));
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.productId === productId);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], qty: next[idx].qty + safeQty };
          return next;
        }
        return [...prev, { productId, qty: safeQty }];
      });
      const prod = products.find((p) => p.id === productId);
      pushToast(`Dodano do koszyka: ${prod?.name || 'Produkt'} (${safeQty} ${prod?.unit || 'szt.'})`, 'success');
    },
    [products, pushToast],
  );

  const updateCartQty = useCallback((productId: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    setCart((prev) => prev.map((i) => (i.productId === productId ? { ...i, qty: Math.round(qty) } : i)));
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.qty, 0), [cart]);

  // Fleet mutations
  const saveFleetUnit = useCallback(
    async (unit: Omit<FleetUnit, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => {
      const sanitized = {
        ...unit,
        code: unit.code.toUpperCase().replace(/[^A-Z0-9_-]/g, '-').slice(0, 24) || 'RGE-NEW',
        name: unit.name.trim().slice(0, 120),
        vehicleModel: unit.vehicleModel.trim().slice(0, 100),
        trailerSpec: unit.trailerSpec.trim().slice(0, 160),
        city: unit.city.trim().slice(0, 80),
        region: unit.region.trim().slice(0, 80),
        siteName: unit.siteName.trim().slice(0, 140),
        lat: clampNum(Number(unit.lat), -90, 90),
        lng: clampNum(Number(unit.lng), -180, 180),
        shiftMode: unit.shiftMode.trim().slice(0, 60),
        shiftProgress: clampNum(Number(unit.shiftProgress), 0, 100),
        workStage: unit.workStage.trim().slice(0, 140),
        operatorName: unit.operatorName.trim().slice(0, 100),
        batteryEvPct: clampNum(Number(unit.batteryEvPct), 0, 100),
        batteryLifepo4Pct: clampNum(Number(unit.batteryLifepo4Pct), 0, 100),
        batteryLifepo4Kwh: clampNum(Number(unit.batteryLifepo4Kwh), 0, 1000),
        solarOutputKw: clampNum(Number(unit.solarOutputKw), 0, 200),
        galLoadKw: clampNum(Number(unit.galLoadKw), 0, 200),
        emsNetKw: clampNum(Number((unit.solarOutputKw - unit.galLoadKw).toFixed(1)), -200, 200),
        processedKgShift: clampNum(Number(unit.processedKgShift), 0, 100000),
        producedUnitsShift: clampNum(Number(unit.producedUnitsShift), 0, 100000),
        targetUnitsShift: clampNum(Number(unit.targetUnitsShift), 1, 100000),
        currentMaterial: unit.currentMaterial.trim().slice(0, 120),
        galleryUrls: unit.galleryUrls.slice(0, 6),
        lastTelemetryIso: new Date().toISOString(),
      };

      const targetId = existingId || sanitizeId(`unit-${sanitized.code.toLowerCase()}-${Date.now().toString(36)}`);

      if (user && isRealAdmin && (dbSeeded || !existingId || dbFleet.some((u) => u.id === existingId))) {
        try {
          const ref = doc(db, 'fleetUnits', targetId);
          if (existingId && dbFleet.some((u) => u.id === existingId)) {
            await updateDoc(ref, { ...sanitized, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, { ...sanitized, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
          }
          await appendLog(
            'fleet',
            existingId ? `Zaktualizowano jednostkę ${sanitized.code}` : `Dodano jednostkę ${sanitized.code}`,
            targetId,
            `${sanitized.city} · ${sanitized.siteName}`,
          );
          pushToast(`Zapisano jednostkę ${sanitized.code} w Firestore.`, 'success');
          return;
        } catch (err) {
          handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `fleetUnits/${targetId}`);
        }
      }

      setDemoFleet((prev) =>
        existingId
          ? prev.map((u) => (u.id === existingId ? { ...u, ...sanitized, id: existingId } : u))
          : [{ ...sanitized, id: targetId }, ...prev],
      );
      await appendLog(
        'fleet',
        existingId ? `Zaktualizowano jednostkę ${sanitized.code} (demo)` : `Dodano jednostkę ${sanitized.code} (demo)`,
        targetId,
        `${sanitized.city} · ${sanitized.siteName}`,
      );
      pushToast(`Zapisano jednostkę ${sanitized.code} (tryb demo).`, 'success');
    },
    [user, isRealAdmin, dbSeeded, dbFleet, appendLog, pushToast],
  );

  const updateUnitShiftAndStatus = useCallback(
    async (
      unitId: string,
      patch: Partial<Pick<FleetUnit, 'status' | 'shiftMode' | 'shiftProgress' | 'workStage' | 'processedKgShift' | 'producedUnitsShift' | 'visibility'>>,
    ) => {
      const unit = fleetUnits.find((u) => u.id === unitId);
      if (!unit) return;
      const cleanPatch = {
        ...(patch.status !== undefined ? { status: patch.status as FleetStatus } : {}),
        ...(patch.shiftMode !== undefined ? { shiftMode: patch.shiftMode.slice(0, 60) } : {}),
        ...(patch.shiftProgress !== undefined ? { shiftProgress: clampNum(patch.shiftProgress, 0, 100) } : {}),
        ...(patch.workStage !== undefined ? { workStage: patch.workStage.slice(0, 140) } : {}),
        ...(patch.processedKgShift !== undefined ? { processedKgShift: clampNum(patch.processedKgShift, 0, 100000) } : {}),
        ...(patch.producedUnitsShift !== undefined ? { producedUnitsShift: clampNum(patch.producedUnitsShift, 0, 100000) } : {}),
        ...(patch.visibility !== undefined ? { visibility: patch.visibility } : {}),
        lastTelemetryIso: new Date().toISOString(),
      };

      if (user && isRealAdmin && dbFleet.some((u) => u.id === unitId)) {
        try {
          await updateDoc(doc(db, 'fleetUnits', unitId), { ...cleanPatch, updatedAt: serverTimestamp() });
          await appendLog('fleet', `Zmiana statusu / zmiany ${unit.code}`, unitId, JSON.stringify(cleanPatch).slice(0, 300));
          pushToast(`Zaktualizowano pracę jednostki ${unit.code}.`, 'success');
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `fleetUnits/${unitId}`);
        }
      }

      setDemoFleet((prev) => prev.map((u) => (u.id === unitId ? { ...u, ...cleanPatch } : u)));
      await appendLog('fleet', `Zmiana statusu / zmiany ${unit.code} (demo)`, unitId, `Postęp: ${cleanPatch.shiftProgress ?? unit.shiftProgress}%`);
      pushToast(`Zaktualizowano pracę jednostki ${unit.code} (tryb demo).`, 'success');
    },
    [fleetUnits, user, isRealAdmin, dbFleet, appendLog, pushToast],
  );

  const updateUnitTelemetrySnapshot = useCallback(
    async (
      unitId: string,
      snapshot: Pick<
        FleetUnit,
        'batteryEvPct' | 'batteryLifepo4Pct' | 'batteryLifepo4Kwh' | 'solarOutputKw' | 'galLoadKw' | 'emsNetKw'
      >,
    ) => {
      const unit = fleetUnits.find((u) => u.id === unitId);
      if (!unit) return;
      const cleanSnap = {
        batteryEvPct: clampNum(Math.round(snapshot.batteryEvPct), 0, 100),
        batteryLifepo4Pct: clampNum(Math.round(snapshot.batteryLifepo4Pct), 0, 100),
        batteryLifepo4Kwh: clampNum(Number(snapshot.batteryLifepo4Kwh.toFixed(1)), 0, 1000),
        solarOutputKw: clampNum(Number(snapshot.solarOutputKw.toFixed(1)), 0, 200),
        galLoadKw: clampNum(Number(snapshot.galLoadKw.toFixed(1)), 0, 200),
        emsNetKw: clampNum(Number(snapshot.emsNetKw.toFixed(1)), -200, 200),
        lastTelemetryIso: new Date().toISOString(),
      };

      if (user && isRealAdmin && dbFleet.some((u) => u.id === unitId)) {
        try {
          await updateDoc(doc(db, 'fleetUnits', unitId), { ...cleanSnap, updatedAt: serverTimestamp() });
          await appendLog(
            'fleet',
            `Zapisano snapshot telemetrii EMS ${unit.code}`,
            unitId,
            `PV ${cleanSnap.solarOutputKw} kW · GAL ${cleanSnap.galLoadKw} kW · LiFePO4 ${cleanSnap.batteryLifepo4Pct}%`,
          );
          pushToast(`Zapisano snapshot telemetrii ${unit.code} w Firestore.`, 'success');
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `fleetUnits/${unitId}`);
        }
      }

      setDemoFleet((prev) => prev.map((u) => (u.id === unitId ? { ...u, ...cleanSnap } : u)));
      await appendLog(
        'fleet',
        `Zapisano snapshot EMS ${unit.code} (demo)`,
        unitId,
        `PV ${cleanSnap.solarOutputKw} kW · LiFePO4 ${cleanSnap.batteryLifepo4Pct}%`,
      );
      pushToast(`Zastosowano odczyt symulacji dla ${unit.code}.`, 'success');
    },
    [fleetUnits, user, isRealAdmin, dbFleet, appendLog, pushToast],
  );

  const deleteFleetUnit = useCallback(
    async (unitId: string) => {
      const unit = fleetUnits.find((u) => u.id === unitId);
      if (user && isRealAdmin && dbFleet.some((u) => u.id === unitId)) {
        try {
          await deleteDoc(doc(db, 'fleetUnits', unitId));
          await appendLog('fleet', `Usunięto jednostkę ${unit?.code || unitId}`, unitId, 'Usunięto z rejestru floty.');
          pushToast('Usunięto jednostkę z bazy.', 'info');
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `fleetUnits/${unitId}`);
        }
      }
      setDemoFleet((prev) => prev.filter((u) => u.id !== unitId));
      pushToast('Usunięto jednostkę (tryb demo).', 'info');
    },
    [fleetUnits, user, isRealAdmin, dbFleet, appendLog, pushToast],
  );

  // Work reports
  const submitWorkReport = useCallback(
    async (payload: {
      unitId: string;
      unitCode: string;
      reportType: WorkReportType;
      title: string;
      notes: string;
      reportedProgress: number;
      processedKg: number;
    }) => {
      const reportId = sanitizeId(`rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
      const nowIso = new Date().toISOString();
      const authorRole: UserRole = user ? (isRealAdmin ? 'admin' : 'client') : effectiveRole;

      if (user && user.emailVerified && dbFleet.some((u) => u.id === payload.unitId)) {
        try {
          await setDoc(doc(db, 'workReports', reportId), {
            unitId: payload.unitId,
            unitCode: payload.unitCode.slice(0, 24),
            authorId: user.uid,
            authorName: (profile?.displayName || user.displayName || user.email || 'Użytkownik').slice(0, 120),
            authorRole,
            reportType: payload.reportType,
            title: payload.title.trim().slice(0, 140),
            notes: payload.notes.trim().slice(0, 1000),
            reportedProgress: clampNum(payload.reportedProgress, 0, 100),
            processedKg: clampNum(payload.processedKg, 0, 100000),
            status: 'pending',
            reviewedBy: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await appendLog('verification', `Nowy raport prac: ${payload.unitCode}`, reportId, payload.title.slice(0, 200));
          pushToast('Zgłoszenie postępu zapisane w Firestore.', 'success');
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `workReports/${reportId}`);
        }
      }

      setDemoReports((prev) => [
        {
          id: reportId,
          unitId: payload.unitId,
          unitCode: payload.unitCode,
          authorId: user?.uid || 'demo-client-1',
          authorName: profile?.displayName || user?.displayName || (effectiveRole === 'admin' ? 'Administrator (Demo)' : 'Klient (Demo)'),
          authorRole,
          reportType: payload.reportType,
          title: payload.title.trim(),
          notes: payload.notes.trim(),
          reportedProgress: clampNum(payload.reportedProgress, 0, 100),
          processedKg: clampNum(payload.processedKg, 0, 100000),
          status: 'pending',
          reviewedBy: '',
          createdAtIso: nowIso,
        },
        ...prev,
      ]);
      await appendLog('verification', `Nowy raport prac: ${payload.unitCode} (demo)`, reportId, payload.title);
      pushToast('Zgłoszenie postępu zostało dodane (tryb demo).', 'success');
    },
    [user, isRealAdmin, effectiveRole, profile, dbFleet, appendLog, pushToast],
  );

  const reviewWorkReport = useCallback(
    async (reportId: string, status: WorkReportStatus, applyToUnit = true) => {
      const rep = workReports.find((r) => r.id === reportId);
      if (!rep) return;
      const reviewer = (user?.email || 'rec.global2@gmail.com').slice(0, 120);

      if (user && isRealAdmin && dbReports.some((r) => r.id === reportId)) {
        try {
          await updateDoc(doc(db, 'workReports', reportId), {
            status,
            reviewedBy: reviewer,
            updatedAt: serverTimestamp(),
          });
          if (status === 'approved' && applyToUnit && dbFleet.some((u) => u.id === rep.unitId)) {
            await updateDoc(doc(db, 'fleetUnits', rep.unitId), {
              shiftProgress: clampNum(rep.reportedProgress, 0, 100),
              processedKgShift: clampNum(rep.processedKg, 0, 100000),
              lastTelemetryIso: new Date().toISOString(),
              updatedAt: serverTimestamp(),
            });
          }
          await appendLog(
            'verification',
            `${status === 'approved' ? 'Zatwierdzono' : 'Odrzucono'} raport ${rep.unitCode}`,
            reportId,
            rep.title,
          );
          pushToast(status === 'approved' ? 'Raport zatwierdzony i zsynchronizowany z jednostką.' : 'Raport odrzucony.', 'success');
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `workReports/${reportId}`);
        }
      }

      setDemoReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status, reviewedBy: reviewer } : r)));
      if (status === 'approved' && applyToUnit) {
        setDemoFleet((prev) =>
          prev.map((u) =>
            u.id === rep.unitId
              ? { ...u, shiftProgress: rep.reportedProgress, processedKgShift: rep.processedKg, lastTelemetryIso: new Date().toISOString() }
              : u,
          ),
        );
      }
      await appendLog('verification', `${status === 'approved' ? 'Zatwierdzono' : 'Odrzucono'} raport ${rep.unitCode} (demo)`, reportId, rep.title);
      pushToast(status === 'approved' ? 'Raport zatwierdzony (tryb demo).' : 'Raport odrzucony (tryb demo).', 'info');
    },
    [workReports, user, isRealAdmin, dbReports, dbFleet, appendLog, pushToast],
  );

  // Product mutations
  const saveProduct = useCallback(
    async (product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => {
      const sanitized = {
        ...product,
        sku: product.sku.toUpperCase().replace(/[^A-Z0-9_-]/g, '-').slice(0, 36) || 'RGE-SKU',
        name: product.name.trim().slice(0, 140),
        equivalentOf: product.equivalentOf.trim().slice(0, 80),
        summary: product.summary.trim().slice(0, 600),
        priceNetPln: clampNum(Number(product.priceNetPln), 0, 1000000),
        unitsPerPallet: clampNum(Math.round(Number(product.unitsPerPallet)), 1, 10000),
        areaPerUnitM2: clampNum(Number(product.areaPerUnitM2), 0, 1000),
        weightKg: clampNum(Number(product.weightKg), 0, 50000),
        stockQty: clampNum(Math.round(Number(product.stockQty)), 0, 1000000),
        minOrderB2B: clampNum(Math.round(Number(product.minOrderB2B)), 1, 100000),
        b2bDiscountPct: clampNum(Number(product.b2bDiscountPct), 0, 60),
        dimensions: product.dimensions.trim().slice(0, 80),
        fireClass: product.fireClass.trim().slice(0, 32),
        recycledContentPct: clampNum(Number(product.recycledContentPct), 0, 100),
        co2SavedKgPerUnit: clampNum(Number(product.co2SavedKgPerUnit), 0, 10000),
        dppCode: product.dppCode.trim().slice(0, 48),
        dppBatch: product.dppBatch.trim().slice(0, 48),
        dppCert: product.dppCert.trim().slice(0, 120),
        dppOriginUnit: product.dppOriginUnit.trim().slice(0, 40),
        imageUrl: product.imageUrl.trim().slice(0, 300),
        isActive: Boolean(product.isActive),
      };

      const targetId = existingId || sanitizeId(`prod-${sanitized.sku.toLowerCase()}-${Date.now().toString(36)}`);

      if (user && isRealAdmin && (dbSeeded || !existingId || dbProducts.some((p) => p.id === existingId))) {
        try {
          const ref = doc(db, 'products', targetId);
          if (existingId && dbProducts.some((p) => p.id === existingId)) {
            await updateDoc(ref, { ...sanitized, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, { ...sanitized, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
          }
          await appendLog(
            'marketplace',
            existingId ? `Edycja produktu ${sanitized.sku}` : `Dodano produkt ${sanitized.sku}`,
            targetId,
            `${sanitized.name} · ${sanitized.priceNetPln} zł netto · stan ${sanitized.stockQty}`,
          );
          pushToast(`Zapisano produkt ${sanitized.sku} w Firestore.`, 'success');
          return;
        } catch (err) {
          handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `products/${targetId}`);
        }
      }

      setDemoProducts((prev) =>
        existingId
          ? prev.map((p) => (p.id === existingId ? { ...p, ...sanitized, id: existingId } : p))
          : [{ ...sanitized, id: targetId }, ...prev],
      );
      await appendLog('marketplace', existingId ? `Edycja ${sanitized.sku} (demo)` : `Dodano ${sanitized.sku} (demo)`, targetId, sanitized.name);
      pushToast(`Zapisano produkt ${sanitized.sku} (tryb demo).`, 'success');
    },
    [user, isRealAdmin, dbSeeded, dbProducts, appendLog, pushToast],
  );

  const quickUpdateProduct = useCallback(
    async (
      productId: string,
      patch: Partial<Pick<Product, 'priceNetPln' | 'stockQty' | 'isActive' | 'b2bDiscountPct'>>,
    ) => {
      const prod = products.find((p) => p.id === productId);
      if (!prod) return;
      const cleanPatch = {
        ...(patch.priceNetPln !== undefined ? { priceNetPln: clampNum(Number(patch.priceNetPln), 0, 1000000) } : {}),
        ...(patch.stockQty !== undefined ? { stockQty: clampNum(Math.round(Number(patch.stockQty)), 0, 1000000) } : {}),
        ...(patch.b2bDiscountPct !== undefined ? { b2bDiscountPct: clampNum(Number(patch.b2bDiscountPct), 0, 60) } : {}),
        ...(patch.isActive !== undefined ? { isActive: Boolean(patch.isActive) } : {}),
      };

      if (user && isRealAdmin && dbProducts.some((p) => p.id === productId)) {
        try {
          await updateDoc(doc(db, 'products', productId), { ...cleanPatch, updatedAt: serverTimestamp() });
          await appendLog('marketplace', `Szybka aktualizacja ${prod.sku}`, productId, JSON.stringify(cleanPatch));
          pushToast(`Zaktualizowano ${prod.sku}.`, 'success');
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
        }
      }

      setDemoProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, ...cleanPatch } : p)));
      await appendLog('marketplace', `Szybka aktualizacja ${prod.sku} (demo)`, productId, JSON.stringify(cleanPatch));
      pushToast(`Zaktualizowano ${prod.sku} (tryb demo).`, 'success');
    },
    [products, user, isRealAdmin, dbProducts, appendLog, pushToast],
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      const prod = products.find((p) => p.id === productId);
      if (user && isRealAdmin && dbProducts.some((p) => p.id === productId)) {
        try {
          await deleteDoc(doc(db, 'products', productId));
          await appendLog('marketplace', `Usunięto produkt ${prod?.sku || productId}`, productId, prod?.name || '');
          pushToast('Produkt został usunięty.', 'info');
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
        }
      }
      setDemoProducts((prev) => prev.filter((p) => p.id !== productId));
      pushToast('Produkt został usunięty (tryb demo).', 'info');
    },
    [products, user, isRealAdmin, dbProducts, appendLog, pushToast],
  );

  // Orders
  const placeOrder = useCallback(
    async (payload: {
      customerType: CustomerType;
      customerName: string;
      customerEmail: string;
      companyName: string;
      nip: string;
      deliveryAddress: string;
      deliveryCity: string;
      deliveryPostal: string;
      notes: string;
    }): Promise<Order> => {
      const lineItems: OrderLineItem[] = [];
      let subtotalNet = 0;
      let discountTotal = 0;
      let totalWeight = 0;
      let totalCo2 = 0;
      let totalUnits = 0;

      for (const item of cart.slice(0, 25)) {
        const prod = products.find((p) => p.id === item.productId);
        if (!prod || item.qty <= 0) continue;
        const lineNet = Number((prod.priceNetPln * item.qty).toFixed(2));
        const qualifiesB2B = payload.customerType === 'b2b' && item.qty >= prod.minOrderB2B;
        const lineDiscount = qualifiesB2B ? Number((lineNet * (prod.b2bDiscountPct / 100)).toFixed(2)) : 0;
        subtotalNet += lineNet;
        discountTotal += lineDiscount;
        totalWeight += prod.weightKg * item.qty;
        totalCo2 += prod.co2SavedKgPerUnit * item.qty;
        totalUnits += item.qty;
        lineItems.push({
          productId: prod.id,
          sku: prod.sku,
          name: prod.name,
          qty: item.qty,
          unit: prod.unit,
          unitPriceNet: prod.priceNetPln,
          lineNetPln: lineNet,
        });
      }

      if (lineItems.length === 0) {
        throw new Error('Koszyk jest pusty.');
      }

      const netAfterDiscount = Math.max(0, subtotalNet - discountTotal);
      const vatPln = Number((netAfterDiscount * 0.23).toFixed(2));
      const totalGrossPln = Number((netAfterDiscount + vatPln).toFixed(2));
      const orderSeq = Math.floor(1050 + Math.random() * 8900);
      const orderNumber = `RGE-2026-${orderSeq}`;
      const orderId = sanitizeId(`ord-${Date.now()}-${orderSeq}`);
      const nowIso = new Date().toISOString();

      const orderDocData = {
        orderNumber,
        userId: user?.uid || 'demo-client-1',
        customerType: payload.customerType,
        customerName: payload.customerName.trim().slice(0, 120),
        customerEmail: payload.customerEmail.trim().slice(0, 200),
        companyName: payload.companyName.trim().slice(0, 160),
        nip: payload.nip.trim().slice(0, 24),
        deliveryAddress: payload.deliveryAddress.trim().slice(0, 200),
        deliveryCity: payload.deliveryCity.trim().slice(0, 80),
        deliveryPostal: payload.deliveryPostal.trim().slice(0, 16),
        notes: payload.notes.trim().slice(0, 600),
        itemsCount: totalUnits,
        subtotalNetPln: Number(subtotalNet.toFixed(2)),
        discountPln: Number(discountTotal.toFixed(2)),
        vatPln,
        totalGrossPln,
        totalWeightKg: Number(totalWeight.toFixed(1)),
        totalCo2SavedKg: Number(totalCo2.toFixed(1)),
        status: 'new' as OrderStatus,
        assignedUnitCode: '',
        items: lineItems,
      };

      if (user && user.emailVerified) {
        try {
          await setDoc(doc(db, 'orders', orderId), {
            ...orderDocData,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await appendLog(
            'order',
            `Nowe zamówienie ${orderNumber}`,
            orderId,
            `${payload.customerType.toUpperCase()} · ${lineItems.length} poz. · brutto ${totalGrossPln.toFixed(2)} zł`,
          );
          clearCart();
          pushToast(`Zamówienie ${orderNumber} zostało zapisane.`, 'success');
          return { id: orderId, ...orderDocData, createdAtIso: nowIso };
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
        }
      }

      const demoOrder: Order = { id: orderId, ...orderDocData, createdAtIso: nowIso };
      setDemoOrders((prev) => [demoOrder, ...prev]);
      setDemoProducts((prev) =>
        prev.map((p) => {
          const ordered = lineItems.find((li) => li.productId === p.id);
          return ordered ? { ...p, stockQty: Math.max(0, p.stockQty - ordered.qty) } : p;
        }),
      );
      await appendLog('order', `Nowe zamówienie ${orderNumber} (demo)`, orderId, `Brutto ${totalGrossPln.toFixed(2)} zł`);
      clearCart();
      pushToast(`Zamówienie ${orderNumber} złożone (tryb demo).`, 'success');
      return demoOrder;
    },
    [cart, products, user, appendLog, clearCart, pushToast],
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus, assignedUnitCode?: string) => {
      const ord = orders.find((o) => o.id === orderId);
      if (!ord) return;

      if (user && dbOrders.some((o) => o.id === orderId)) {
        try {
          const patch: Record<string, unknown> = { status, updatedAt: serverTimestamp() };
          if (isRealAdmin && assignedUnitCode !== undefined) {
            patch.assignedUnitCode = assignedUnitCode.slice(0, 24);
          }
          await updateDoc(doc(db, 'orders', orderId), patch);
          await appendLog('order', `Zmiana statusu ${ord.orderNumber} → ${status}`, orderId, assignedUnitCode ? `Jednostka: ${assignedUnitCode}` : 'Aktualizacja realizacji');
          pushToast(`Zaktualizowano status zamówienia ${ord.orderNumber}.`, 'success');
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
        }
      }

      setDemoOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? { ...o, status, assignedUnitCode: assignedUnitCode !== undefined ? assignedUnitCode : o.assignedUnitCode }
            : o,
        ),
      );
      pushToast(`Zaktualizowano status zamówienia ${ord.orderNumber} (tryb demo).`, 'success');
    },
    [orders, user, isRealAdmin, dbOrders, appendLog, pushToast],
  );

  // API Connectors
  const saveConnector = useCallback(
    async (conn: Omit<ApiConnector, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => {
      const sanitized = {
        ...conn,
        name: conn.name.trim().slice(0, 120),
        endpointUrl: conn.endpointUrl.trim().slice(0, 300),
        authHeaderName: conn.authHeaderName.trim().slice(0, 64),
        pollIntervalSec: clampNum(Math.round(Number(conn.pollIntervalSec)), 5, 86400),
        lastSyncIso: conn.lastSyncIso || new Date().toISOString(),
        lastSyncMessage: conn.lastSyncMessage.slice(0, 240),
        mappingNotes: conn.mappingNotes.trim().slice(0, 400),
      };
      const targetId = existingId || sanitizeId(`conn-${Date.now()}`);

      if (user && isRealAdmin && (dbSeeded || !existingId || dbConnectors.some((c) => c.id === existingId))) {
        try {
          const ref = doc(db, 'apiConnectors', targetId);
          if (existingId && dbConnectors.some((c) => c.id === existingId)) {
            await updateDoc(ref, { ...sanitized, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, { ...sanitized, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
          }
          await appendLog('api', existingId ? `Edycja konektora ${sanitized.name}` : `Dodano konektor ${sanitized.name}`, targetId, `${sanitized.mode.toUpperCase()} · ${sanitized.endpointUrl}`);
          pushToast('Zapisano konfigurację API.', 'success');
          return;
        } catch (err) {
          handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `apiConnectors/${targetId}`);
        }
      }

      setDemoConnectors((prev) =>
        existingId
          ? prev.map((c) => (c.id === existingId ? { ...c, ...sanitized, id: existingId } : c))
          : [{ ...sanitized, id: targetId }, ...prev],
      );
      pushToast('Zapisano konfigurację API (tryb demo).', 'success');
    },
    [user, isRealAdmin, dbSeeded, dbConnectors, appendLog, pushToast],
  );

  const deleteConnector = useCallback(
    async (connectorId: string) => {
      if (user && isRealAdmin && dbConnectors.some((c) => c.id === connectorId)) {
        try {
          await deleteDoc(doc(db, 'apiConnectors', connectorId));
          pushToast('Usunięto konektor API.', 'info');
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `apiConnectors/${connectorId}`);
        }
      }
      setDemoConnectors((prev) => prev.filter((c) => c.id !== connectorId));
      pushToast('Usunięto konektor API (tryb demo).', 'info');
    },
    [user, isRealAdmin, dbConnectors, pushToast],
  );

  const simulateTelemetryPulse = useCallback(() => {
    const nowIso = new Date().toISOString();
    setDemoFleet((prev) =>
      prev.map((u) => {
        if (u.status !== 'active' && u.status !== 'charging') {
          return { ...u, lastTelemetryIso: nowIso };
        }
        const deltaPv = Number(((Math.random() - 0.5) * 0.6).toFixed(1));
        const solar = clampNum(Number((u.solarOutputKw + deltaPv).toFixed(1)), 0.4, 8.2);
        const net = Number((solar - u.galLoadKw).toFixed(1));
        const nextProgress = u.status === 'active' ? clampNum(u.shiftProgress + 1, 0, 100) : u.shiftProgress;
        const nextProcessed = u.status === 'active' ? u.processedKgShift + Math.round(12 + Math.random() * 18) : u.processedKgShift;
        const nextBattery =
          u.status === 'charging'
            ? clampNum(u.batteryLifepo4Pct + 1, 0, 100)
            : clampNum(u.batteryLifepo4Pct - (net < -4 ? 1 : 0), 12, 100);
        return {
          ...u,
          solarOutputKw: solar,
          emsNetKw: net,
          shiftProgress: nextProgress,
          processedKgShift: nextProcessed,
          batteryLifepo4Pct: nextBattery,
          lastTelemetryIso: nowIso,
        };
      }),
    );
  }, []);

  const syncConnectorNow = useCallback(
    async (connectorId: string) => {
      const conn = apiConnectors.find((c) => c.id === connectorId);
      if (!conn) return;
      const nowIso = new Date().toISOString();
      let syncStatus: ApiConnector['lastSyncStatus'] = 'demo';
      let syncMsg = 'Zsynchronizowano dane z lokalnego symulatora demo.';

      if (conn.mode === 'live' && conn.endpointUrl.startsWith('http')) {
        try {
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 6000);
          const resp = await fetch(conn.endpointUrl, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            signal: controller.signal,
          });
          window.clearTimeout(timer);
          if (!resp.ok) {
            syncStatus = 'error';
            syncMsg = `Endpoint zwrócił HTTP ${resp.status}. Zachowano ostatnie poprawne dane.`;
          } else {
            const payload = (await resp.json()) as unknown;
            const count = Array.isArray(payload) ? payload.length : 1;
            syncStatus = 'ok';
            syncMsg = `Połączono Live API (${resp.status}) — pobrano ${count} rekord(ów).`;
            if (Array.isArray(payload) && conn.sourceType === 'telemetry') {
              // Merge matching telemetry fields by unit code into live preview state
              setDemoFleet((prev) =>
                prev.map((unit) => {
                  const match = payload.find(
                    (row) => row && typeof row === 'object' && 'code' in row && (row as { code: string }).code === unit.code,
                  ) as Partial<FleetUnit> | undefined;
                  if (!match) return unit;
                  return {
                    ...unit,
                    ...(typeof match.shiftProgress === 'number' ? { shiftProgress: clampNum(match.shiftProgress, 0, 100) } : {}),
                    ...(typeof match.batteryEvPct === 'number' ? { batteryEvPct: clampNum(match.batteryEvPct, 0, 100) } : {}),
                    ...(typeof match.batteryLifepo4Pct === 'number' ? { batteryLifepo4Pct: clampNum(match.batteryLifepo4Pct, 0, 100) } : {}),
                    ...(typeof match.solarOutputKw === 'number' ? { solarOutputKw: clampNum(match.solarOutputKw, 0, 200) } : {}),
                    ...(typeof match.galLoadKw === 'number' ? { galLoadKw: clampNum(match.galLoadKw, 0, 200) } : {}),
                    lastTelemetryIso: nowIso,
                  };
                }),
              );
            }
          }
        } catch {
          syncStatus = 'error';
          syncMsg = 'Brak odpowiedzi / blokada CORS — przełącz na tryb Demo lub skonfiguruj proxy API.';
        }
      } else {
        simulateTelemetryPulse();
        syncStatus = 'demo';
        syncMsg = `Symulacja Demo zakończona — odświeżono telemetrię ${fleetUnits.length} jednostek.`;
      }

      if (user && isRealAdmin && dbConnectors.some((c) => c.id === connectorId)) {
        try {
          await updateDoc(doc(db, 'apiConnectors', connectorId), {
            lastSyncIso: nowIso,
            lastSyncStatus: syncStatus,
            lastSyncMessage: syncMsg.slice(0, 240),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `apiConnectors/${connectorId}`);
        }
      } else {
        setDemoConnectors((prev) =>
          prev.map((c) =>
            c.id === connectorId ? { ...c, lastSyncIso: nowIso, lastSyncStatus: syncStatus, lastSyncMessage: syncMsg } : c,
          ),
        );
      }

      await appendLog('api', `Synchronizacja: ${conn.name}`, connectorId, syncMsg);
      pushToast(syncMsg, syncStatus === 'error' ? 'error' : 'success');
    },
    [apiConnectors, fleetUnits.length, simulateTelemetryPulse, user, isRealAdmin, dbConnectors, appendLog, pushToast],
  );

  // User RBAC management
  const updateUserRoleAndStatus = useCallback(
    async (targetUser: UserProfile, role: UserRole, status: 'active' | 'suspended') => {
      if (user && isRealAdmin && dbUsers.some((u) => u.id === targetUser.id)) {
        try {
          await updateDoc(doc(db, 'users', targetUser.id), { role, status, updatedAt: serverTimestamp() });
          if (role === 'admin') {
            await setDoc(doc(db, 'admins', targetUser.uid), {
              uid: targetUser.uid,
              email: targetUser.email,
              grantedBy: user.uid,
              createdAt: serverTimestamp(),
            });
          } else if (targetUser.uid !== user.uid) {
            await deleteDoc(doc(db, 'admins', targetUser.uid));
          }
          await appendLog('user', `Zmiana roli: ${targetUser.email}`, targetUser.uid, `Rola: ${role} · Status: ${status}`);
          pushToast(`Zaktualizowano uprawnienia użytkownika ${targetUser.email}.`, 'success');
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.id}`);
        }
      }

      setDemoUsers((prev) => prev.map((u) => (u.id === targetUser.id ? { ...u, role, status } : u)));
      pushToast(`Zaktualizowano rolę użytkownika ${targetUser.email} (tryb demo).`, 'success');
    },
    [user, isRealAdmin, dbUsers, appendLog, pushToast],
  );

  const updateOwnProfile = useCallback(
    async (patch: { displayName: string; companyName: string; nip: string; phone: string }) => {
      const clean = {
        displayName: patch.displayName.trim().slice(0, 120),
        companyName: patch.companyName.trim().slice(0, 160),
        nip: patch.nip.trim().slice(0, 24),
        phone: patch.phone.trim().slice(0, 32),
      };
      if (user) {
        try {
          await updateDoc(doc(db, 'users', user.uid), { ...clean, updatedAt: serverTimestamp() });
          setProfile((prev) => (prev ? { ...prev, ...clean } : prev));
          pushToast('Zapisano dane profilu i firmy.', 'success');
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
      }
      pushToast('Zaloguj się przez Google, aby zapisać profil na stałe.', 'info');
    },
    [user, pushToast],
  );

  const value: AppContextValue = {
    authReady,
    user,
    profile,
    effectiveRole,
    isRealAdmin,
    previewRole,
    setPreviewRole,
    signInWithGoogle,
    signOutUser,
    authBusy,
    hasEntered,
    enterAsGuest,
    exitToLogin,
    lang,
    toggleLang,
    usingFirestore,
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
    cart,
    cartOpen,
    setCartOpen,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    cartCount,
    saveFleetUnit,
    updateUnitShiftAndStatus,
    updateUnitTelemetrySnapshot,
    deleteFleetUnit,
    submitWorkReport,
    reviewWorkReport,
    saveProduct,
    quickUpdateProduct,
    deleteProduct,
    placeOrder,
    updateOrderStatus,
    saveConnector,
    deleteConnector,
    syncConnectorNow,
    updateUserRoleAndStatus,
    updateOwnProfile,
    simulateTelemetryPulse,
    toasts,
    pushToast,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
