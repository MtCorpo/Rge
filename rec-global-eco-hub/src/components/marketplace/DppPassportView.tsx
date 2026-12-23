import { useMemo, useState } from 'react';
import { Award, Check, Copy, Download, Leaf, Recycle, ShieldCheck } from 'lucide-react';
import { CATEGORY_LABELS, type Product } from '../../types';
import { formatNumber } from '../../utils/format';

interface DppPassportViewProps {
  product: Product;
}

interface ParsedCertificate {
  code: string;
  scope: string;
  status: string;
}

function resolveCertScope(code: string): string {
  const upper = code.toUpperCase();
  if (upper.startsWith('ETA')) return 'Europejska Ocena Techniczna (EOTA)';
  if (upper.includes('14025') || upper.startsWith('EPD')) return 'Deklaracja Środowiskowa Typu III (LCA / EPD)';
  if (upper.includes('FSC')) return 'Certyfikat surowca wtórnego (Chain of Custody)';
  if (upper.includes('E0')) return 'Zerowa emisja formaldehydu i LZO';
  if (upper.includes('EN 13986') || upper.includes('EN 15283') || upper.includes('EN 1338') || upper.includes('EN 634') || upper.includes('EN 14322') || upper.includes('EN 14592') || upper.includes('PN-EN')) {
    return 'Zharmonizowana norma wyrobu budowlanego (CE)';
  }
  if (upper.includes('REI') || upper.includes('RW')) return 'Klasyfikacja ogniowa i akustyczna';
  if (upper.includes('F3')) return 'Klasa mrozoodporności nawierzchni';
  return 'Weryfikacja jakościowa MTC Grupa / Rec Global Eco';
}

function buildQrGrid(seed: string): boolean[] {
  // Deterministic 9x9 matrix with 3 corner finder anchors for ESPR DPP verification preview
  const size = 9;
  const cells = new Array<boolean>(size * size).fill(false);
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const inTopLeft = r < 3 && c < 3;
      const inTopRight = r < 3 && c >= size - 3;
      const inBottomLeft = r >= size - 3 && c < 3;
      if (inTopLeft || inTopRight || inBottomLeft) {
        const lr = r >= size - 3 ? r - (size - 3) : r;
        const lc = c >= size - 3 ? c - (size - 3) : c;
        cells[r * size + c] = !(lr === 1 && lc === 1);
      } else {
        hash = Math.imul(hash ^ (r * 31 + c * 17), 16777619);
        cells[r * size + c] = ((hash >>> 0) % 10) < 5;
      }
    }
  }
  return cells;
}

export function buildDppJsonPayload(product: Product) {
  const avoided = product.co2SavedKgPerUnit;
  const conventionalCo2 = Number((avoided * 1.48).toFixed(1));
  const rgeCo2 = Number(Math.max(1.2, conventionalCo2 - avoided).toFixed(1));
  const eolRecyclabilityPct =
    product.category === 'akcesoria' ? 98 : product.category === 'kostka' ? 96 : 92;

  return {
    standard: 'EU Digital Product Passport (ESPR) — Rec Global Eco / MTC Grupa',
    dppCode: product.dppCode,
    batch: product.dppBatch,
    sku: product.sku,
    productName: product.name,
    category: CATEGORY_LABELS[product.category],
    conventionalEquivalent: product.equivalentOf,
    originMobileUnit: product.dppOriginUnit,
    dimensions: product.dimensions,
    fireReactionClass: product.fireClass,
    unitWeightKg: product.weightKg,
    circularity: {
      recycledContentPct: product.recycledContentPct,
      virginMineralBinderPct: Math.max(0, 100 - product.recycledContentPct),
      endOfLifeRecyclabilityPct: eolRecyclabilityPct,
      vocFormaldehydeClass: 'E0 (Zero LZO)',
    },
    carbonFootprintLca: {
      rgeNetFootprintKgCo2e: rgeCo2,
      conventionalBaselineKgCo2e: conventionalCo2,
      avoidedCo2KgPerUnit: avoided,
      reductionPct: conventionalCo2 > 0 ? Math.round((avoided / conventionalCo2) * 100) : 0,
      processingEnergySource: 'OZE PV + LiFePO4 + GAL Enegajzer (Zero-Emission)',
    },
    ecologicalCertificates: product.dppCert
      .split('·')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((code) => ({ code, scope: resolveCertScope(code), status: 'Aktywny' })),
    exportedAt: new Date().toISOString(),
  };
}

export function downloadDppJson(product: Product) {
  const dppDoc = buildDppJsonPayload(product);
  const blob = new Blob([JSON.stringify(dppDoc, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${product.dppCode}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function DppPassportView({ product }: DppPassportViewProps) {
  const [copied, setCopied] = useState(false);

  const lca = useMemo(() => {
    const avoided = product.co2SavedKgPerUnit;
    const conventionalCo2 = Number(Math.max(avoided + 1.5, avoided * 1.48).toFixed(1));
    const rgeCo2 = Number(Math.max(1.2, conventionalCo2 - avoided).toFixed(1));
    const reductionPct = Math.round((avoided / conventionalCo2) * 100);
    const stageA1A3 = Number((rgeCo2 * 0.68).toFixed(1));
    const stageA4 = Number((rgeCo2 * 0.18).toFixed(1));
    const stageC1C4 = Number((rgeCo2 - stageA1A3 - stageA4).toFixed(1));
    return {
      avoided,
      conventionalCo2,
      rgeCo2,
      reductionPct,
      stageA1A3,
      stageA4,
      stageC1C4,
    };
  }, [product]);

  const recyclability = useMemo(() => {
    const recycled = product.recycledContentPct;
    const binder = Math.max(0, 100 - recycled);
    const eolRecovery =
      product.category === 'akcesoria' ? 98 : product.category === 'kostka' ? 96 : 92;
    return { recycled, binder, eolRecovery };
  }, [product]);

  const certificates: ParsedCertificate[] = useMemo(
    () =>
      product.dppCert
        .split('·')
        .map((c) => c.trim())
        .filter(Boolean)
        .map((code) => ({
          code,
          scope: resolveCertScope(code),
          status: 'Zweryfikowany',
        })),
    [product.dppCert],
  );

  const qrCells = useMemo(() => buildQrGrid(product.dppCode), [product.dppCode]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(product.dppCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Identity & Verification Stamp */}
      <div className="bg-[#0E1217] border border-[#252C37] rounded-md p-4 flex items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 text-emerald-400 font-medium">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Cyfrowy Paszport Produktu (DPP / ESPR)</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#CBD5E1]">
            <span className="font-mono text-sm font-semibold text-[#E6EBF1] tabular-nums">
              {product.dppCode}
            </span>
            <span className="text-[#4B5668]" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Partia {product.dppBatch}</span>
          </div>
          <div className="text-[11px] text-[#94A0B2] truncate">
            Źródło produkcji: <span className="text-[#E6EBF1]">{product.dppOriginUnit}</span>
          </div>
        </div>

        {/* Verification QR Matrix */}
        <div
          aria-label={`Kod weryfikacyjny ${product.dppCode}`}
          className="shrink-0 bg-white p-1.5 rounded border border-[#2B3442]"
        >
          <svg width="54" height="54" viewBox="0 0 9 9" shapeRendering="crispEdges" role="img" aria-label={product.dppCode}>
            {qrCells.map((filled, idx) =>
              filled ? (
                <rect key={idx} x={idx % 9} y={Math.floor(idx / 9)} width="1" height="1" fill="#0B0D10" />
              ) : null,
            )}
          </svg>
        </div>
      </div>

      {/* Carbon Footprint & LCA Comparison */}
      <div className="bg-[#0E1217] border border-[#252C37] rounded-md p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-[#E6EBF1]">
            <Leaf className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <span>Ślad węglowy (LCA) i redukcja CO₂e</span>
          </div>
          <span className="font-mono font-semibold text-emerald-400 tabular-nums">
            -{lca.reductionPct}% vs {product.equivalentOf}
          </span>
        </div>

        <div className="space-y-2.5">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-[#CBD5E1]">Rec Global Eco (produkcja OZE / GAL Enegajzer)</span>
              <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                {formatNumber(lca.rgeCo2, 1)} kg CO₂e / {product.unit}
              </span>
            </div>
            <div className="h-2 bg-[#1B222C] rounded-sm overflow-hidden">
              <div
                className="h-full bg-emerald-500"
                style={{ width: `${Math.max(8, Math.round((lca.rgeCo2 / lca.conventionalCo2) * 100))}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-[#7D8A9C]">Konwencjonalny odpowiednik ({product.equivalentOf})</span>
              <span className="font-mono text-[#94A0B2] tabular-nums">
                {formatNumber(lca.conventionalCo2, 1)} kg CO₂e / {product.unit}
              </span>
            </div>
            <div className="h-2 bg-[#1B222C] rounded-sm overflow-hidden">
              <div className="h-full bg-[#4B5668] w-full" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1E2530] text-[11px]">
          <div>
            <div className="text-[#7D8A9C]">A1–A3 OZE / GAL</div>
            <div className="font-mono font-medium text-[#E6EBF1] tabular-nums mt-0.5">
              {formatNumber(lca.stageA1A3, 1)} kg
            </div>
          </div>
          <div>
            <div className="text-[#7D8A9C]">A4 Transport EV</div>
            <div className="font-mono font-medium text-[#E6EBF1] tabular-nums mt-0.5">
              {formatNumber(lca.stageA4, 1)} kg
            </div>
          </div>
          <div>
            <div className="text-[#7D8A9C]">Uniknięta emisja</div>
            <div className="font-mono font-semibold text-emerald-400 tabular-nums mt-0.5">
              -{formatNumber(lca.avoided, 1)} kg
            </div>
          </div>
        </div>
      </div>

      {/* Recyclability & Circularity Metrics */}
      <div className="bg-[#0E1217] border border-[#252C37] rounded-md p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-[#E6EBF1]">
            <Recycle className="w-4 h-4 text-sky-400" aria-hidden="true" />
            <span>Wskaźniki cyrkularności i recyklingu</span>
          </div>
          <span className="font-mono text-[#CBD5E1] tabular-nums">
            Odzysk EoL: {recyclability.eolRecovery}%
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="h-2.5 w-full rounded-sm overflow-hidden flex bg-[#1B222C]">
            <div
              className="bg-emerald-500 h-full"
              style={{ width: `${recyclability.recycled}%` }}
              title={`Frakcja z recyklingu: ${recyclability.recycled}%`}
            />
            <div
              className="bg-[#4B5668] h-full"
              style={{ width: `${recyclability.binder}%` }}
              title={`Spoiwo mineralne pierwotne: ${recyclability.binder}%`}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#94A0B2]">
            <span>
              <span className="text-emerald-400 font-mono font-semibold tabular-nums">
                {recyclability.recycled}%
              </span>{' '}
              surowiec wtórny
            </span>
            <span>
              <span className="text-[#CBD5E1] font-mono tabular-nums">{recyclability.binder}%</span>{' '}
              spoiwo mineralne
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1E2530] text-[11px]">
          <div>
            <div className="text-[#7D8A9C]">Recykling wsadu</div>
            <div className="font-mono font-semibold text-[#E6EBF1] tabular-nums mt-0.5">
              {recyclability.recycled}%
            </div>
          </div>
          <div>
            <div className="text-[#7D8A9C]">Ponowny odzysk</div>
            <div className="font-mono font-semibold text-[#E6EBF1] tabular-nums mt-0.5">
              {recyclability.eolRecovery}%
            </div>
          </div>
          <div>
            <div className="text-[#7D8A9C]">Emisja LZO / Formaldehyd</div>
            <div className="font-mono font-semibold text-emerald-400 mt-0.5">Klasa E0</div>
          </div>
        </div>
      </div>

      {/* Ecological Certificates & Technical Specs */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 font-semibold text-[#E6EBF1]">
          <Award className="w-4 h-4 text-amber-400" aria-hidden="true" />
          <span>Certyfikaty ekologiczne i normy techniczne</span>
        </div>

        <div className="divide-y divide-[#252C37] border border-[#252C37] rounded-md bg-[#0E1217]">
          {certificates.map((cert) => (
            <div key={cert.code} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono font-semibold text-[#E6EBF1]">{cert.code}</div>
                <div className="text-[11px] text-[#94A0B2] truncate">{cert.scope}</div>
              </div>
              <span className="text-[11px] font-medium text-emerald-400 whitespace-nowrap shrink-0">
                {cert.status}
              </span>
            </div>
          ))}
        </div>

        <div className="divide-y divide-[#252C37] border-y border-[#252C37] text-xs">
          {[
            ['Wymiary nominalne', product.dimensions],
            ['Klasa reakcji na ogień', product.fireClass],
            ['Masa jednostkowa', `${formatNumber(product.weightKg, 1)} kg / ${product.unit}`],
            ['Pakowanie paletowe', `${product.unitsPerPallet} ${product.unit} / paleta`],
          ].map(([label, val]) => (
            <div key={label} className="flex items-center justify-between gap-4 py-2">
              <span className="text-[#94A0B2]">{label}</span>
              <span className="font-mono text-[#E6EBF1] tabular-nums text-right">{val}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Footer Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={() => void handleCopyCode()}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:text-[#E6EBF1] bg-[#181D25] hover:bg-[#222935] border border-[#2B3442] rounded-md transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Skopiowano ID' : 'Kopiuj ID DPP'}
        </button>

        <button
          type="button"
          onClick={() => downloadDppJson(product)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-md transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Pobierz paszport DPP (JSON)
        </button>
      </div>
    </div>
  );
}
