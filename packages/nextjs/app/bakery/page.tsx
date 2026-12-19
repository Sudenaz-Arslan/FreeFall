"use client";

import { useState } from "react";
import Link from "next/link";
import { parseEther } from "viem";
import { useScaffoldWriteContract } from "~~/hooks/scaffold-eth";

const toWei = (v: string) => {
  try {
    return parseEther(v);
  } catch {
    return undefined;
  }
};

const Bakery = () => {
  const [name, setName] = useState("Çikolatalı pasta");
  const [start, setStart] = useState("0.1");
  const [floor, setFloor] = useState("0.03");
  const [blocks, setBlocks] = useState("150");
  const [msg, setMsg] = useState("");

  const { writeContractAsync, isPending } = useScaffoldWriteContract("Freefall");

  const startW = toWei(start);
  const floorW = toWei(floor);
  const blocksN = /^\d+$/.test(blocks) && Number(blocks) > 0 ? BigInt(blocks) : undefined;
  const valid =
    !!name.trim() && startW !== undefined && floorW !== undefined && blocksN !== undefined && startW > floorW;

  const create = async () => {
    if (!valid) return;
    try {
      setMsg("Onay bekleniyor...");
      await writeContractAsync({
        functionName: "createListing",
        args: [name, startW!, floorW!, blocksN!],
      });
      setMsg("İlan açıldı. Fiyat şimdi blok blok düşüyor.");
    } catch (e) {
      console.error(e);
      setMsg("Hata oldu, tarayıcı konsoluna bak.");
    }
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-6 py-10">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Fırın paneli</h1>
        <p className="mt-2 opacity-60">Günün sonunda artan ürünü listele. Fiyat her blokta taban fiyata doğru düşer.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-5">
        <div className="rounded-xl border border-base-300 bg-base-100 p-6 md:col-span-3">
          <div className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs uppercase tracking-wider opacity-60">Ürün adı</span>
              <input className="input input-bordered w-full" value={name} onChange={e => setName(e.target.value)} />
            </label>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs uppercase tracking-wider opacity-60">Başlangıç (MON)</span>
                <input className="input input-bordered w-full" value={start} onChange={e => setStart(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs uppercase tracking-wider opacity-60">Taban (MON)</span>
                <input className="input input-bordered w-full" value={floor} onChange={e => setFloor(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs uppercase tracking-wider opacity-60">Süre (blok)</span>
                <input
                  className="input input-bordered w-full"
                  value={blocks}
                  onChange={e => setBlocks(e.target.value)}
                />
              </label>
            </div>
            {!valid && <p className="text-sm text-error">Başlangıç fiyatı taban fiyattan büyük olmalı.</p>}
            <button className="btn btn-primary" disabled={isPending || !valid} onClick={create}>
              {isPending ? "Gönderiliyor..." : "İlanı aç"}
            </button>
            {msg && <p className="text-sm opacity-80">{msg}</p>}
            <Link href="/showcase" className="text-sm text-primary hover:underline">
              Vitrine git →
            </Link>
          </div>
        </div>

        <div className="rounded-xl border border-base-300 bg-base-100 p-6 md:col-span-2">
          <div className="text-xs uppercase tracking-wider opacity-60">Önizleme</div>
          <div className="mt-3 text-xl font-semibold">{name || "Ürün adı"}</div>
          <svg viewBox="0 0 240 100" className="mt-4 w-full">
            <line x1="0" y1="90" x2="240" y2="90" stroke="#2a2a31" strokeDasharray="4 4" />
            <polyline points="0,10 240,90" fill="none" stroke="#a78bfa" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="0" cy="10" r="4" fill="#a78bfa" />
            <circle cx="240" cy="90" r="4" fill="#a78bfa" />
          </svg>
          <div className="mt-2 flex justify-between font-mono text-sm">
            <span>{start} MON</span>
            <span className="opacity-60">{blocks} blokta</span>
            <span>{floor} MON</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Bakery;
