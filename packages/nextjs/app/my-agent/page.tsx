"use client";

import { useState } from "react";
import { formatEther, isAddress, parseEther } from "viem";
import { useAccount } from "wagmi";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";

const AGENTS = [
  { name: "🐇 Sabırsız", address: "0xac79C6C09845450f14c55F4B7A807EC94A675C16" },
  { name: "🐢 Cimri", address: "0x4F9064DffcB5D47ecE1bf0f52287708d3D779B52" },
  { name: "🦊 Akıllı", address: "0x55141338bAfAE3FED8992dd07dB98C1A4e03A9aD" },
];

const Ajanim = () => {
  const { address } = useAccount();
  const [agent, setAgent] = useState(AGENTS[0].address);
  const [budget, setBudget] = useState("0.3");
  const [perItem, setPerItem] = useState("0.08");
  const [total, setTotal] = useState("0.2");
  const [msg, setMsg] = useState("");

  const validAgent = isAddress(agent);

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
      setMsg("Kaydedildi ✅ Ajan bu limitleri aşamaz.");
      await Promise.all([refetchBalance(), refetchLimit()]);
    } catch (e) {
      console.error(e);
      setMsg("Hata oldu, tarayıcı konsoluna bak.");
    }
  };

  return (
    <div className="p-8 flex flex-col items-center gap-4">
      <h1 className="text-4xl font-bold">Ajanım</h1>
      <p className="opacity-70">Bütçeni ve limitlerini belirle. Ajan bunların dışına çıkamaz, kontrat engeller.</p>

      <p>Kontrat bakiyem: {myBalance !== undefined ? formatEther(myBalance) : "-"} MON</p>

      <div className="flex gap-2">
        {AGENTS.map(a => (
          <button
            key={a.address}
            className={`btn btn-sm ${agent === a.address ? "btn-primary" : "btn-outline"}`}
            onClick={() => setAgent(a.address)}
          >
            {a.name}
          </button>
        ))}
      </div>

      <label className="form-control w-full max-w-md">
        <span className="label-text">Ajan adresi</span>
        <input className="input input-bordered" value={agent} onChange={e => setAgent(e.target.value)} />
        {!validAgent && <span className="text-error text-sm">Geçersiz adres</span>}
      </label>

      <label className="form-control w-full max-w-md">
        <span className="label-text">Yatırılacak bütçe (MON, 0 = yatırma)</span>
        <input className="input input-bordered" value={budget} onChange={e => setBudget(e.target.value)} />
      </label>
      <label className="form-control w-full max-w-md">
        <span className="label-text">Ürün başı en yüksek fiyat (MON)</span>
        <input className="input input-bordered" value={perItem} onChange={e => setPerItem(e.target.value)} />
      </label>
      <label className="form-control w-full max-w-md">
        <span className="label-text">Toplam harcama limiti (MON)</span>
        <input className="input input-bordered" value={total} onChange={e => setTotal(e.target.value)} />
      </label>

      <button className="btn btn-primary" disabled={isPending || !validAgent} onClick={save}>
        {isPending ? "Gönderiliyor..." : "Kaydet"}
      </button>
      {msg && <p>{msg}</p>}

      {limit && (
        <div className="card bg-base-100 p-4 shadow">
          <p className="font-bold">Kayıtlı limit</p>
          <p>Ürün başı: {formatEther(limit[0])} MON</p>
          <p>Toplam: {formatEther(limit[1])} MON</p>
          <p>Harcanan: {formatEther(limit[2])} MON</p>
        </div>
      )}
    </div>
  );
};

export default Ajanim;
