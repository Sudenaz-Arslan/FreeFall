"use client";

import { useState } from "react";
import { formatEther, parseEther } from "viem";
import { useAccount } from "wagmi";
import { RainbowKitCustomConnectButton } from "~~/components/scaffold-eth";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";

export const HumanBuyer = ({ id, sold, name }: { id: string; sold: boolean; name: string }) => {
  const { address } = useAccount();
  const [msg, setMsg] = useState("");
  const listingId = BigInt(id);

  const { data: bal, refetch: refetchBal } = useScaffoldReadContract({
    contractName: "Freefall",
    functionName: "balance",
    args: [address],
  });
  const { refetch: refetchListing } = useScaffoldReadContract({
    contractName: "Freefall",
    functionName: "listings",
    args: [listingId],
  });
  const { writeContractAsync, isPending } = useScaffoldWriteContract({ contractName: "Freefall" });

  if (!address) {
    return (
      <div className="mt-6 flex flex-col items-center gap-2">
        <div className="text-lg opacity-80">👤 Sen de ajanlarla yarış:</div>
        <RainbowKitCustomConnectButton />
      </div>
    );
  }

  const deposit = async () => {
    setMsg("");
    try {
      await writeContractAsync({ functionName: "deposit", value: parseEther("0.2") });
      await refetchBal();
    } catch (e) {
      console.error(e);
    }
  };

  const buy = async () => {
    setMsg("");
    try {
      await writeContractAsync({ functionName: "buy", args: [listingId] });
      const { data: l } = await refetchListing();
      const won = l?.[7]?.toLowerCase() === address.toLowerCase();
      setMsg(won ? `🎉 Kaptın! ${name} senin.` : "😅 Kaçırdın, ajan senden hızlıydı!");
      await refetchBal();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="mt-6 flex flex-col items-center gap-3">
      <div className="flex items-center gap-3">
        <span className="text-sm opacity-70">
          👤 Bakiyen: {bal !== undefined ? Number(formatEther(bal)).toFixed(3) : "-"} MON
        </span>
        <button className="btn btn-sm btn-outline" disabled={isPending} onClick={deposit}>
          +0,2 MON yükle
        </button>
      </div>
      <button className="btn btn-warning btn-lg w-64 text-2xl" disabled={isPending || sold} onClick={buy}>
        {isPending ? "Gönderiliyor..." : sold ? "Satıldı" : "👤 AL!"}
      </button>
      {msg && <div className="text-2xl font-bold">{msg}</div>}
    </div>
  );
};
