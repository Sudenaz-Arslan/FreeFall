"use client";

import { useEffect, useRef, useState } from "react";
import { HumanBuyer } from "./_components/HumanBuyer";
import { QRCodeSVG } from "qrcode.react";
import { foodEmoji } from "~~/utils/foodEmoji";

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
const LINE_COLORS: Record<string, string> = { sabirsiz: "#facc15", akilli: "#c084fc", cimri: "#fb923c" };

const withTxLinks = (line: string) =>
  line.split(/(0x[a-fA-F0-9]{64})/).map((part, i) =>
    /^0x[a-fA-F0-9]{64}$/.test(part) ? (
      <a key={i} href={EXPLORER + part} target="_blank" rel="noreferrer" className="link text-violet-300">
        {part.slice(0, 10)}…
      </a>
    ) : (
      <span key={i}>{part}</span>
    ),
  );

const agentStatus = (thought: string) => {
  if (/Aldım/.test(thought)) return { label: "BAŞARILI ✅", cls: "border-green-400/70 bg-green-500/10 text-green-300" };
  if (/Kaçırdım|reddedildi/.test(thought))
    return { label: "KAÇIRDI ❌", cls: "border-red-400/50 bg-red-500/5 text-red-300" };
  if (/ŞİMDİ|gönderdim/.test(thought))
    return { label: "TETİKLENDİ ⚡", cls: "border-yellow-300/70 bg-yellow-400/10 text-yellow-200" };
  return { label: "BEKLİYOR ⏳", cls: "border-white/10 bg-white/5 text-amber-200" };
};

const Chip = ({ children, live }: { children: React.ReactNode; live?: boolean }) => (
  <div
    className={`rounded-lg border px-3 py-1.5 text-sm ${
      live ? "border-green-400/60 bg-green-500/10 text-green-300" : "border-white/10 bg-white/5"
    }`}
  >
    {children}
  </div>
);

export default function StagePage() {
  const [data, setData] = useState<Thoughts | null>(null);
  const [audienceUrl, setAudienceUrl] = useState("");
  const lastPrice = useRef<Record<string, string>>({});
  const frozen = useRef<Record<string, string>>({});
  const history = useRef<Record<string, number[]>>({});

  useEffect(() => {
    setAudienceUrl(process.env.NEXT_PUBLIC_AUDIENCE_URL ?? `${window.location.origin}/showcase`);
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
        Ajan bekleniyor... (agent klasöründe <code className="mx-2">npm start</code> çalıştır)
      </div>
    );
  }

  for (const l of data.listings) {
    if (!l.sold) {
      lastPrice.current[l.id] = l.price;
      const h = (history.current[l.id] ??= []);
      if (h[h.length - 1] !== +l.price) h.push(+l.price);
      if (h.length > 120) h.shift();
    } else if (!(l.id in frozen.current)) frozen.current[l.id] = lastPrice.current[l.id] ?? l.price;
  }
  const listings = data.listings.map(l => (l.sold ? { ...l, price: frozen.current[l.id] ?? l.price } : l));
  const soldList = listings.filter(l => l.sold);
  const savedMon = soldList.reduce((sum, l) => sum + (+l.startPrice - +l.price), 0);
  const open = listings.filter(l => !l.sold);
  const hero = open[open.length - 1] ?? listings[listings.length - 1];
  const others = listings.filter(l => l.id !== hero?.id).slice(-6);
  const { stats } = data;

  // Grafik: kaydedilen fiyatlar + ajan hedef çizgileri
  const W = 600;
  const H = 150;
  const top = hero ? +hero.startPrice : 1;
  const bottom = hero ? +hero.floorPrice : 0;
  const y = (p: number) => (top === bottom ? H / 2 : ((top - p) / (top - bottom)) * (H - 10) + 5);
  const pts = hero ? [top, ...(history.current[hero.id] ?? [])] : [];
  if (hero?.sold) pts.push(+hero.price);
  const step = pts.length > 1 ? (W * 0.85) / (pts.length - 1) : 0;
  const path = pts.map((p, i) => `${i ? "L" : "M"}${(i * step).toFixed(1)},${y(p).toFixed(1)}`).join(" ");
  const lastX = (pts.length - 1) * step;
  const targets = data.agents
    .map(a => ({ a, m: a.thought.match(/hedefim ([\d.]+)/) }))
    .filter(t => t.m && hero && t.a.thought.includes(hero.name))
    .map(t => ({ key: t.a.key, label: `${t.a.emoji} ${t.a.name}`, v: +(t.m as RegExpMatchArray)[1] }));

  const winnerLine = hero?.sold
    ? data.log.find(e => e.line.startsWith(`✅ ${hero.name} satıldı`))?.line.split("satıldı: ")[1]
    : undefined;

  const txRows = data.log
    .map(e => ({ e, m: e.line.match(/^(\S+) (\S+): (Aldım!|Kaçırdım)(.*)$/u) }))
    .filter(r => r.m)
    .slice(0, 5)
    .map(({ e, m }) => {
      const mm = m as RegExpMatchArray;
      const tx = mm[4].match(/0x[a-fA-F0-9]{64}/)?.[0];
      const product =
        mm[3] === "Aldım!" ? mm[4].split(",")[0].trim() : mm[4].replace(", ", "").split(" başkasına")[0].trim();
      return { t: e.t, agent: `${mm[1]} ${mm[2]}`, won: mm[3] === "Aldım!", product, tx };
    });

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#120d24] via-[#0d0d14] to-[#1a0f2e] p-5 text-white">
      <div className="mx-auto max-w-7xl space-y-5">
        {/* Üst bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 px-5 py-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-2xl shadow-lg shadow-violet-500/30">
              🍰
            </div>
            <div>
              <div className="text-2xl font-black tracking-wide">FREEFALL · CANLI SAHNE</div>
              <div className="text-sm opacity-60">Monad Testnet (10143) · fiyat her blokta düşer, ilk alan kazanır</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Chip>🧊 Blok #{data.block}</Chip>
            <Chip>⏱️ Kesinleşme ~0,6 sn</Chip>
            <Chip>🟣 MONAD TESTNET</Chip>
            <Chip live>● CANLI</Chip>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {/* Ürün + grafik */}
          <div className="rounded-2xl border border-violet-400/40 bg-white/5 p-6 shadow-xl shadow-violet-900/30 lg:col-span-2">
            {hero ? (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-3xl font-bold">
                      {foodEmoji(hero.name)} {hero.name}
                    </div>
                    <div className="mt-1 text-sm opacity-60">
                      {hero.sold
                        ? "Satıldı, çöpe gitmedi 🎉"
                        : `${hero.blocksLeft} blok kaldı (~${(hero.blocksLeft * BLOCK_SEC).toFixed(0)} sn)`}
                    </div>
                  </div>
                  <div className="text-7xl">{foodEmoji(hero.name)}</div>
                </div>
                <div className="my-2 font-mono text-7xl font-black">
                  <span className={hero.sold ? "text-green-400" : "text-white"}>{hero.price}</span>{" "}
                  <span className="bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-5xl text-transparent">
                    MON
                  </span>
                </div>
                <div className="text-sm opacity-60">
                  Başlangıç {hero.startPrice} MON → Taban {hero.floorPrice} MON
                </div>

                <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 h-40 w-full">
                  <defs>
                    <linearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {targets.map(t => (
                    <g key={t.key}>
                      <line
                        x1="0"
                        x2={W}
                        y1={y(t.v)}
                        y2={y(t.v)}
                        stroke={LINE_COLORS[t.key] ?? "#aaa"}
                        strokeDasharray="5 5"
                        strokeOpacity="0.7"
                      />
                      <text x={W - 4} y={y(t.v) - 4} textAnchor="end" fontSize="12" fill={LINE_COLORS[t.key] ?? "#aaa"}>
                        {t.label} ({t.v.toFixed(4)})
                      </text>
                    </g>
                  ))}
                  {pts.length > 1 && (
                    <>
                      <path d={`${path} L${lastX},${H} L0,${H} Z`} fill="url(#fill)" />
                      <path d={path} fill="none" stroke="#a78bfa" strokeWidth="3" />
                      <circle cx={lastX} cy={y(pts[pts.length - 1])} r="6" fill={hero.sold ? "#4ade80" : "#a78bfa"} />
                    </>
                  )}
                </svg>

                {hero.sold ? (
                  <div className="mt-3 rounded-xl border border-green-400/70 bg-green-500/15 p-4 text-center text-2xl font-bold text-green-300">
                    🏆 SATILDI! {winnerLine ? `Kazanan: ${winnerLine}` : ""} · {hero.price} MON
                  </div>
                ) : (
                  <HumanBuyer key={hero.id} id={hero.id} sold={hero.sold} name={hero.name} price={hero.price} />
                )}
              </>
            ) : (
              <h1 className="py-20 text-center text-4xl">🧺 Yeni ürün bekleniyor...</h1>
            )}
            {others.length > 0 && (
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {others.map(l => (
                  <div
                    key={l.id}
                    className={`rounded-full border px-3 py-1 text-sm ${
                      l.sold ? "border-green-400/40 text-green-300" : "border-white/20"
                    }`}
                  >
                    {foodEmoji(l.name)} {l.name}: {l.price} MON {l.sold && "✓"}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Ajan düşünceleri */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <div className="mb-3 font-bold tracking-wide">🤖 CANLI AJAN DÜŞÜNCELERİ</div>
            <div className="space-y-3">
              {data.agents.map(a => {
                const s = agentStatus(a.thought);
                return (
                  <div key={a.key} className={`rounded-xl border p-4 ${s.cls}`}>
                    <div className="flex items-center justify-between">
                      <div className="text-xl font-bold text-white">
                        {a.emoji} {a.name.toUpperCase()}
                      </div>
                      <div className="text-xs opacity-80">
                        🏆 {a.wins} · ❌ {a.misses}
                      </div>
                    </div>
                    <p className="my-2 text-sm text-white/90">💭 {withTxLinks(a.thought)}</p>
                    <div className="text-xs font-bold">[{s.label}]</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-4">
          {/* Sayaçlar */}
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="rounded-xl bg-white/5 p-3">
              <div className="text-xs opacity-60">Çöpten kurtarılan</div>
              <div className="text-3xl font-black text-green-400">🍰 {soldList.length}</div>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <div className="text-xs opacity-60">Toplam deneme</div>
              <div className="text-3xl font-black">{stats.attempts}</div>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <div className="text-xs opacity-60">Kazanan / Kaçıran</div>
              <div className="text-3xl font-black">
                <span className="text-green-400">{stats.sold}</span>/
                <span className="text-red-400">{stats.missed}</span>
              </div>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <div className="text-xs opacity-60">Son onay</div>
              <div className="text-3xl font-black text-violet-300">{(stats.lastConfirmMs / 1000).toFixed(2)} sn</div>
            </div>
            <div className="col-span-2 text-center text-xs opacity-60">
              Müşteri tasarrufu: {savedMon.toFixed(3)} MON
            </div>
          </div>

          {/* Son işlemler */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 lg:col-span-2">
            <div className="mb-2 font-bold">⛓️ Son işlemler</div>
            <table className="w-full text-sm">
              <thead className="text-left text-xs opacity-60">
                <tr>
                  <th className="py-1">Saat</th>
                  <th>Ajan</th>
                  <th>Ürün</th>
                  <th>Tx</th>
                  <th className="text-right">Durum</th>
                </tr>
              </thead>
              <tbody>
                {txRows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-3 text-center opacity-50">
                      Henüz işlem yok
                    </td>
                  </tr>
                )}
                {txRows.map(r => (
                  <tr key={r.t + r.agent} className="border-t border-white/5">
                    <td className="py-1.5 font-mono opacity-70">{new Date(r.t).toLocaleTimeString("tr-TR")}</td>
                    <td>{r.agent}</td>
                    <td>
                      {foodEmoji(r.product)} {r.product}
                    </td>
                    <td>
                      {r.tx ? (
                        <a href={EXPLORER + r.tx} target="_blank" rel="noreferrer" className="link text-violet-300">
                          {r.tx.slice(0, 10)}…
                        </a>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="text-right">
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-bold ${
                          r.won ? "bg-green-500/20 text-green-300" : "bg-red-500/20 text-red-300"
                        }`}
                      >
                        {r.won ? "SOLD" : "MISSED"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* QR */}
          <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-4">
            {audienceUrl && (
              <div className="rounded-xl bg-white p-2">
                <QRCodeSVG value={audienceUrl} size={110} />
              </div>
            )}
            <div>
              <div className="font-bold">👥 SEYİRCİ KATILIMI</div>
              <div className="mt-1 text-sm opacity-80">Kameranı okut, ajanlarla yarış!</div>
            </div>
          </div>
        </div>

        {/* Canlı akış */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="mb-2 font-bold">📜 Canlı akış</div>
          <ul className="max-h-40 space-y-1 overflow-y-auto font-mono text-sm">
            {data.log.slice(0, 8).map(e => (
              <li key={e.t + e.line}>
                <span className="opacity-50">{new Date(e.t).toLocaleTimeString("tr-TR")}</span> {withTxLinks(e.line)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
