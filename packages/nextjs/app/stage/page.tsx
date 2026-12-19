"use client";

import { useEffect, useRef, useState } from "react";
import { HumanBuyer } from "./_components/HumanBuyer";
import { QRCodeSVG } from "qrcode.react";

type AgentState = { key: string; emoji: string; name: string; thought: string; wins: number; misses: number };
type PanelListing = {
  id: string;
  name: string;
  sold: boolean;
  price: string;
  startPrice: string;
  floorPrice: string;
  blocksLeft: number;
};
type Thoughts = {
  updatedAt: number;
  block: string;
  agents: AgentState[];
  stats: { attempts: number; sold: number; missed: number; lastConfirmMs: number };
  listings: PanelListing[];
  log: { t: number; line: string }[];
};

const BLOCK_SEC = 0.3;
const EXPLORER = "https://testnet.monadvision.com/tx/";

const withTxLinks = (line: string) =>
  line.split(/(0x[a-fA-F0-9]{64})/).map((part, i) =>
    /^0x[a-fA-F0-9]{64}$/.test(part) ? (
      <a key={i} href={EXPLORER + part} target="_blank" rel="noreferrer" className="link link-warning">
        {part.slice(0, 10)}…
      </a>
    ) : (
      <span key={i}>{part}</span>
    ),
  );

export default function StagePage() {
  const [data, setData] = useState<Thoughts | null>(null);
  const [audienceUrl, setAudienceUrl] = useState("");
  const lastPrice = useRef<Record<string, string>>({});
  const frozen = useRef<Record<string, string>>({});

  useEffect(() => {
    setAudienceUrl(process.env.NEXT_PUBLIC_AUDIENCE_URL ?? `${window.location.origin}/`);
    let alive = true;
    const tick = async () => {
      try {
        const res = await fetch(`/agent-thoughts.json?t=${Date.now()}`, { cache: "no-store" });
        if (res.ok && alive) setData(await res.json());
      } catch {
        /* dosya henüz yok */
      }
    };
    tick();
    const id = setInterval(tick, 300);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  if (!data) {
    return (
      <div className="flex h-screen items-center justify-center text-2xl opacity-70">
        Ajan bekleniyor... (agent klasöründe <code className="mx-2">npm run mock</code> çalıştır)
      </div>
    );
  }

  for (const l of data.listings) {
    if (!l.sold) lastPrice.current[l.id] = l.price;
    else if (!(l.id in frozen.current)) frozen.current[l.id] = lastPrice.current[l.id] ?? l.price;
  }
  const listings = data.listings.map(l => (l.sold ? { ...l, price: frozen.current[l.id] ?? l.price } : l));
  const soldList = listings.filter(l => l.sold);
  const savedMon = soldList.reduce((sum, l) => sum + (+l.startPrice - +l.price), 0);
  const open = listings.filter(l => !l.sold);
  const hero = open[0] ?? listings[listings.length - 1];
  const others = listings.filter(l => l.id !== hero?.id);
  const pct = hero
    ? Math.max(0, Math.min(100, ((+hero.price - +hero.floorPrice) / (+hero.startPrice - +hero.floorPrice)) * 100))
    : 0;
  const { stats } = data;

  return (
    <div className="min-h-screen w-full bg-base-200 p-6">
      <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-3">
        <div className="card bg-base-100 shadow-xl lg:col-span-2">
          <div className="card-body items-center text-center">
            <div className="text-sm uppercase tracking-widest opacity-60">Son dakika · fiyat her blokta düşüyor</div>
            {hero ? (
              <>
                <h1 className="text-5xl font-bold">{hero.name}</h1>
                <div className={`my-4 font-mono text-8xl font-black ${hero.sold ? "text-success" : "text-yellow-300"}`}>
                  {hero.price} <span className="text-4xl">MON</span>
                </div>
                {hero.sold ? (
                  <div className="badge badge-success badge-lg p-4 text-xl">SATILDI!</div>
                ) : (
                  <div className="text-xl opacity-80">
                    {hero.blocksLeft} blok kaldı (~{(hero.blocksLeft * BLOCK_SEC).toFixed(0)} sn)
                  </div>
                )}
                <progress className="progress progress-warning mt-4 h-4 w-full" value={pct} max={100} />
                <div className="flex w-full justify-between text-sm opacity-60">
                  <span>taban {hero.floorPrice}</span>
                  <span>başlangıç {hero.startPrice}</span>
                </div>
                <HumanBuyer key={hero.id} id={hero.id} sold={hero.sold} name={hero.name} />
              </>
            ) : (
              <h1 className="text-4xl">Yeni ürün bekleniyor...</h1>
            )}
            {others.length > 0 && (
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {others.map(l => (
                  <div
                    key={l.id}
                    className={`badge badge-lg p-4 ${l.sold ? "badge-ghost line-through" : "badge-outline"}`}
                  >
                    {l.name}: {l.price} MON
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="card bg-base-100 shadow-xl">
            <div className="card-body items-center text-center">
              <div className="text-lg font-semibold">Telefonunla katıl, sen de kapış!</div>
              {audienceUrl && <QRCodeSVG value={audienceUrl} size={170} />}
              <div className="text-xs opacity-60">cüzdanını bağla, ajanlarla yarış</div>
            </div>
          </div>
          <div className="stats stats-vertical bg-base-100 shadow-xl">
            <div className="stat">
              <div className="stat-title">Çöpten kurtarılan ürün</div>
              <div className="stat-value text-success">🍰 {soldList.length}</div>
              <div className="stat-desc">müşteri tasarrufu: {savedMon.toFixed(3)} MON</div>
            </div>
            <div className="stat">
              <div className="stat-title">Alım denemesi</div>
              <div className="stat-value">{stats.attempts}</div>
            </div>
            <div className="stat">
              <div className="stat-title">Kazanan / Reddedilen</div>
              <div className="stat-value">
                <span className="text-success">{stats.sold}</span> / <span className="text-error">{stats.missed}</span>
              </div>
              <div className="stat-desc">aynı ürüne gelen fazla denemeleri Monad anında reddetti</div>
            </div>
            <div className="stat">
              <div className="stat-title">Son onay süresi</div>
              <div className="stat-value text-yellow-300">{(stats.lastConfirmMs / 1000).toFixed(2)} sn</div>
              <div className="stat-desc">blok #{data.block}</div>
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-3 lg:col-span-3">
          {data.agents.map(a => (
            <div key={a.key} className="card bg-base-100 shadow-xl">
              <div className="card-body">
                <div className="flex items-center justify-between">
                  <h2 className="card-title text-2xl">
                    {a.emoji} {a.name}
                  </h2>
                  <div className="badge badge-success">{a.wins} kazandı</div>
                </div>
                <p className="min-h-12 font-mono text-lg">💭 {a.thought}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="card bg-base-100 shadow-xl lg:col-span-3">
          <div className="card-body">
            <h2 className="card-title">Canlı akış</h2>
            <ul className="max-h-48 space-y-1 overflow-y-auto font-mono text-sm">
              {data.log.slice(0, 10).map(e => (
                <li key={e.t + e.line}>
                  <span className="opacity-50">{new Date(e.t).toLocaleTimeString("tr-TR")}</span> {withTxLinks(e.line)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
