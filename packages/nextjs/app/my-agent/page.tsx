"use client";

import { useState } from "react";
import { formatEther, isAddress, parseEther } from "viem";
import { useAccount } from "wagmi";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";

const AGENTS = [
  {
    emoji: "🐇",
    name: "Sabırsız",
    desc: "Fiyat başlangıçtan %30 düşünce alır.",
    address: "0xac79C6C09845450f14c55F4B7A807EC94A675C16",
  },
  {
    emoji: "🐢",
    name: "Cimri",
    desc: "Fiyat tabana %10 yaklaşınca alır.",
    address: "0x4F9064DffcB5D47ecE1bf0f52287708d3D779B52",
  },
  {
    emoji: "🦊",
    name: "Akıllı",
    desc: "Rakip çoksa ve süre azsa hedefini yükseltir.",
    address: "0x55141338bAfAE3FED8992dd07dB98C1A4e03A9aD",
  },
];

const fmt = (v: bigint) => Number(formatEther(v)).toString();

const Ajanim = () => {
  const { address } = useAccount();
  const [agent, setAgent] = useState(AGENTS[0].address);
  const [budget, setBudget] = useState("0.3");
  const [perItem, setPerItem] = useState("0.08");
  const [total, setTotal] = useState("0.2");
  const [msg, setMsg] = useState("");

  const validAgent = isAddress(agent);
  const current = AGENTS.find(a => a.address === agent);

  const { data: myBalance, refetch: refetchBalance } = useScaffoldReadContract({
    contractName: "Freefall",
    functionName: "balance",
    args: [address],
    watch: true,
  });
  const { data: limit, refetch: refetchLimit } = useScaffoldReadContract({
    contractName: "Freefall",
    functionName: "agentLimits",
    args: [address, validAgent ? (agent as `0x${string}`) : undefined],
    watch: true,
  });
  const { writeContractAsync, isPending } = useScaffoldWriteContract("Freefall");

  const save = async () => {
    try {
      setMsg("Onay bekleniyor...");
      if (parseEther(budget) > 0n) {
        await writeContractAsync({ functionName: "deposit", value: parseEther(budget) });
      }
      await writeContractAsync({
        functionName: "setAgent",
        args: [agent as `0x${string}`, parseEther(perItem), parseEther(total)],
      });
      setMsg("Kaydedildi. Ajan artık bu limitlerle çalışıyor.");
      await Promise.all([refetchBalance(), refetchLimit()]);
    } catch (e) {
      console.error(e);
      setMsg("Hata oldu, tarayıcı konsoluna bak.");
    }
  };

  const spentPct = limit && limit[1] > 0n ? Math.min(100, Number((limit[2] * 100n) / limit[1])) : 0;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-6 py-10">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Ajanım</h1>
        <p className="mt-2 opacity-60">Bir ajan seç, bütçesini ve sınırlarını belirle. Gerisini ajan halleder.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {AGENTS.map(a => {
          const active = agent === a.address;
          return (
            <button
              key={a.address}
              onClick={() => setAgent(a.address)}
              className={`rounded-xl border p-5 text-left transition ${
                active ? "border-primary bg-base-100 ring-1 ring-primary" : "border-base-300 bg-base-100 hover:border-primary/50"
              }`}
            >
              <div className="text-3xl">{a.emoji}</div>
              <div className="mt-3 text-lg font-semibold">{a.name}</div>
              <div className="mt-1 text-sm opacity-60">{a.desc}</div>
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-base-300 bg-base-100 p-6 lg:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Limitler {current ? `· ${current.name}` : ""}</h2>
            <span className="text-sm opacity-60">
              Kontrat bakiyem:{" "}
              <span className="font-mono text-base-content">
                {myBalance !== undefined ? fmt(myBalance) : "-"} MON
              </span>
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs uppercase tracking-wider opacity-60">Bütçe (MON)</span>
              <input className="input input-bordered w-full" value={budget} onChange={e => setBudget(e.target.value)} />
              <span className="text-xs opacity-40">0 yazarsan yatırmaz</span>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs uppercase tracking-wider opacity-60">Ürün başı limit</span>
              <input
                className="input input-bordered w-full"
                value={perItem}
                onChange={e => setPerItem(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs uppercase tracking-wider opacity-60">Toplam limit</span>
              <input className="input input-bordered w-full" value={total} onChange={e => setTotal(e.target.value)} />
            </label>
          </div>

          <details className="mt-4">
            <summary className="cursor-pointer text-xs opacity-50">Ajan adresi</summary>
            <input
              className="input input-bordered mt-2 w-full font-mono text-xs"
              value={agent}
              onChange={e => setAgent(e.target.value)}
            />
            {!validAgent && <span className="text-sm text-error">Geçersiz adres</span>}
          </details>

          <button className="btn btn-primary mt-6 w-full" disabled={isPending || !validAgent} onClick={save}>
            {isPending ? "Gönderiliyor..." : "Kaydet"}
          </button>
          {msg && <p className="mt-3 text-sm opacity-80">{msg}</p>}
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-base-300 bg-base-100 p-6">
            <div className="text-xs uppercase tracking-wider opacity-60">Kayıtlı limit</div>
            {limit && limit[1] > 0n ? (
              <div className="mt-4 space-y-3 font-mono text-sm">
                <div className="flex justify-between">
                  <span className="opacity-60">Ürün başı</span>
                  <span>{fmt(limit[0])} MON</span>
                </div>
                <div className="flex justify-between">
                  <span className="opacity-60">Toplam</span>
                  <span>{fmt(limit[1])} MON</span>
                </div>
                <div className="flex justify-between">
                  <span className="opacity-60">Harcanan</span>
                  <span className="text-primary">{fmt(limit[2])} MON</span>
                </div>
                <progress className="progress progress-primary w-full" value={spentPct} max={100} />
              </div>
            ) : (
              <p className="mt-4 text-sm opacity-50">Bu ajan için henüz limit yok.</p>
            )}
          </div>
          <div className="rounded-xl border border-success/40 bg-success/10 p-4 text-sm text-success">
            Ajan bu limitlerin dışına çıkamaz. Kontrat engeller.
          </div>
        </div>
      </div>
    </div>
  );
};

export default Ajanim;
