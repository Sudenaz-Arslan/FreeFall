export type Listing = { id: bigint; name: string; startPrice: bigint; floorPrice: bigint; startBlock: bigint; durationBlocks: bigint; sold: boolean };
export type Market = { block: bigint; recentMissed: number };
export type Strategy = { key: string; emoji: string; name: string; target: (l: Listing, m: Market) => bigint };

// Fiyat araliginin belli bir oranindaki fiyat (0 = taban, 1 = baslangic)
const at = (l: Listing, f: number) =>
  l.floorPrice + ((l.startPrice - l.floorPrice) * BigInt(Math.round(f * 1000))) / 1000n;

export const STRATEGIES: Strategy[] = [
  { key: "sabirsiz", emoji: "🐇", name: "Sabırsız",
    // Fiyat baslangictan %30 dusunce alir
    target: (l) => { const t = (l.startPrice * 70n) / 100n; return t > l.floorPrice ? t : l.floorPrice; } },
  { key: "cimri", emoji: "🐢", name: "Cimri",
    // Fiyat tabana %10 yaklasinca alir
    target: (l) => at(l, 0.1) },
  { key: "akilli", emoji: "🦊", name: "Akıllı",
    // Rakip coksa ve sure azaliyorsa hedefini yukseltir
    target: (l, m) => {
      const left = Math.max(0, 1 - Number(m.block - l.startBlock) / Number(l.durationBlocks));
      let f = 0.3 + 0.3 * (Math.min(m.recentMissed, 5) / 5);
      if (left < 0.25) f += 0.15;
      return at(l, Math.min(f, 0.9));
    } },
];

// Kontratla ayni formul: fiyati her blokta yerelde hesapliyoruz
export function priceAt(l: Listing, block: bigint): bigint {
  const e = block - l.startBlock;
  if (e >= l.durationBlocks) return l.floorPrice;
  return l.startPrice - ((l.startPrice - l.floorPrice) * e) / l.durationBlocks;
}
