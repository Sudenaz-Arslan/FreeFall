"use client";

import { useState } from "react";
import { formatEther, parseEther } from "viem";
import { useAccount } from "wagmi";
import { RainbowKitCustomConnectButton } from "~~/components/scaffold-eth";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";

// Ajansız alım: insan kendi cüzdanıyla yarışır. Bakiyesi yetmezse önce eksik kadar yükler, sonra alır.
export const HumanBuyer = ({ id, sold, name, price }: { id: string; sold: boolean; name: string; price: string }) => {
  const { address } = useAccount();
  const [msg, setMsg] = useState("");
  const [step, setStep] = useState("");
  const listingId = BigInt(id);

  const { data: bal, refetch: refetchBal } = useScaffoldReadContract({
    contractName: "Freefall",
    functionName: "balance",
    args: [address],
    watch: false,
    query: { refetchInterval: 4000 },
  });
  const { refetch: refetchListing } = useScaffoldReadContract({
    contractName: "Freefall",
    functionName: "listings",
    args: [listingId],
    watch: false,
  });
  const { writeContractAsync, isPending } = useScaffoldWriteContract({ contractName: "Freefall" });

  if (!address) {
    return (
      <div className="mt-4 flex flex-col items-center gap-2">
        <div className="text-lg opacity-80">👤 Ajan kullanmadan sen de yarış:</div>
        <RainbowKitCustomConnectButton />
      </div>
    );
  }

  let need = 0n;
  try {
    need = parseEther(price || "0");
  } catch {
    need = 0n;
  }
  const enough = bal !== undefined && bal >= need;

  const buy = async () => {
    setMsg("");
    try {
      if (!enough) {
        setStep("1/2 bakiye yükleniyor...");
        // Fiyat düşüyor, mevcut fiyat + %20 pay her zaman yeter
        await writeContractAsync({ functionName: "deposit", value: need + need / 5n });
        await refetchBal();
      }
      setStep(enough ? "Alınıyor..." : "2/2 alınıyor...");
      await writeContractAsync({ functionName: "buy", args: [listingId] });
      const { data: l } = await refetchListing();
      const won = l?.[7]?.toLowerCase() === address.toLowerCase();
      setMsg(won ? `🎉 Kaptın! ${name} senin.` : "😅 Kaçırdın, ajan senden hızlıydı!");
      await refetchBal();
    } catch (e) {
      console.error(e);
    } finally {
      setStep("");
    }
  };

  return (
    <div className="mt-4 flex flex-col items-center gap-2">
      <button
        className="btn btn-lg w-72 border-0 bg-gradient-to-r from-amber-400 to-orange-500 text-2xl text-black hover:brightness-110"
        disabled={isPending || sold}
        onClick={buy}
      >
        {step || (sold ? "Satıldı" : enough ? "👤 HEMEN AL!" : "👤 Öde ve al")}
      </button>
      <span className="text-xs opacity-60">
        Kontrat bakiyen: {bal !== undefined ? Number(formatEther(bal)).toFixed(3) : "-"} MON
        {!enough && !sold && " · yetmiyorsa önce eksik kadar yüklenir (2 onay)"}
      </span>
      {msg && <div className="text-2xl font-bold">{msg}</div>}
    </div>
  );
};
