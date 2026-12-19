"use client";

import { useState } from "react";
import Link from "next/link";
import { parseEther } from "viem";
import { useScaffoldWriteContract } from "~~/hooks/scaffold-eth";

const Bakery = () => {
  const [name, setName] = useState("Çikolatalı pasta");
  const [start, setStart] = useState("0.1");
  const [floor, setFloor] = useState("0.03");
  const [blocks, setBlocks] = useState("150");
  const [msg, setMsg] = useState("");

  const { writeContractAsync, isPending } = useScaffoldWriteContract("Freefall");

  const create = async () => {
    try {
      setMsg("Onay bekleniyor...");
      await writeContractAsync({
        functionName: "createListing",
        args: [name, parseEther(start), parseEther(floor), BigInt(blocks)],
      });
      setMsg("İlan açıldı ✅ Fiyat şimdi blok blok düşüyor. Canlı panoya geç ve ajanları izle!");
    } catch (e) {
      console.error(e);
      setMsg("Hata oldu, tarayıcı konsoluna bak.");
    }
  };

  return (
    <div className="p-8 flex flex-col items-center gap-4">
      <h1 className="text-4xl font-bold">Fırın paneli</h1>
      <p className="opacity-70">Artan ürünü listele. Fiyat her blokta taban fiyata doğru düşer.</p>

      <label className="form-control w-full max-w-md">
        <span className="label-text">Ürün adı</span>
        <input className="input input-bordered" value={name} onChange={e => setName(e.target.value)} />
      </label>
      <label className="form-control w-full max-w-md">
        <span className="label-text">Başlangıç fiyatı (MON)</span>
        <input className="input input-bordered" value={start} onChange={e => setStart(e.target.value)} />
      </label>
      <label className="form-control w-full max-w-md">
        <span className="label-text">Taban fiyat (MON)</span>
        <input className="input input-bordered" value={floor} onChange={e => setFloor(e.target.value)} />
      </label>
      <label className="form-control w-full max-w-md">
        <span className="label-text">Süre (blok sayısı)</span>
        <input className="input input-bordered" value={blocks} onChange={e => setBlocks(e.target.value)} />
      </label>

      <button className="btn btn-primary" disabled={isPending} onClick={create}>
        {isPending ? "Gönderiliyor..." : "İlanı aç"}
      </button>
      {msg && <p>{msg}</p>}
      <Link href="/showcase" className="link">
        Vitrine git
      </Link>
    </div>
  );
};

export default Bakery;
