"use client";

import { useState } from "react";
import { formatEther, parseEther } from "viem";
import { useAccount } from "wagmi";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";

const ListingCard = ({ id }: { id: bigint }) => {
  const { data: listing } = useScaffoldReadContract({
    contractName: "Freefall",
    functionName: "listings",
    args: [id],
    watch: true,
  });
  const { data: price } = useScaffoldReadContract({
    contractName: "Freefall",
    functionName: "currentPrice",
    args: [id],
    watch: true,
  });
  const { writeContractAsync, isPending } = useScaffoldWriteContract("Freefall");

  if (!listing || price === undefined) return <div className="card bg-base-100 p-6 shadow">Yükleniyor...</div>;

  const name = listing[1];
  const startPrice = listing[2];
  const floorPrice = listing[3];
  const sold = listing[6];
  const buyer = listing[7];

  const range = Number(startPrice - floorPrice);
  const left = range > 0 ? Math.max(0, Math.min(100, (Number(price - floorPrice) / range) * 100)) : 0;

  return (
    <div className="card bg-base-100 shadow-xl p-6 w-80">
      <h3 className="text-2xl font-bold">{name}</h3>
      <p className="text-4xl font-mono my-4">{Number(formatEther(price)).toFixed(4)} MON</p>
      <progress className="progress progress-primary w-full" value={left} max="100"></progress>
      <p className="text-xs opacity-60 mt-1">
        Başlangıç {formatEther(startPrice)} - Taban {formatEther(floorPrice)}
      </p>
      {sold ? (
        <div className="mt-4 badge badge-error badge-lg">Satıldı</div>
      ) : (
        <button
          className="btn btn-primary mt-4"
          disabled={isPending}
          onClick={async () => {
            try {
              await writeContractAsync({ functionName: "buy", args: [id] });
            } catch (e) {
              console.error(e);
            }
          }}
        >
          {isPending ? "Gönderiliyor..." : "Kapış!"}
        </button>
      )}
      {sold && <p className="text-xs mt-2 break-all opacity-60">Alıcı: {buyer}</p>}
    </div>
  );
};

const Vitrin = () => {
  const { address } = useAccount();
  const [amount, setAmount] = useState("0.5");

  const { data: count } = useScaffoldReadContract({
    contractName: "Freefall",
    functionName: "listingCount",
    watch: true,
  });
  const { data: myBalance } = useScaffoldReadContract({
    contractName: "Freefall",
    functionName: "balance",
    args: [address],
    watch: true,
  });
  const { writeContractAsync, isPending } = useScaffoldWriteContract("Freefall");

  const ids = Array.from({ length: Number(count ?? 0n) }, (_, i) => BigInt(i)).reverse().slice(0, 3);

  return (
    <div className="p-8 flex flex-col items-center gap-6">
      <h1 className="text-4xl font-bold">Freefall</h1>
      <p className="opacity-70">Fiyat her blokta düşer. Ajanın zamanında yakalar mı?</p>

      <div className="flex items-center gap-2">
        <span>Kontrat bakiyem: {myBalance !== undefined ? formatEther(myBalance) : "-"} MON</span>
        <input
          className="input input-bordered w-24"
          value={amount}
          onChange={e => setAmount(e.target.value)}
        />
        <button
          className="btn btn-secondary"
          disabled={isPending}
          onClick={async () => {
            try {
              await writeContractAsync({ functionName: "deposit", value: parseEther(amount) });
            } catch (e) {
              console.error(e);
            }
          }}
        >
          Yükle
        </button>
      </div>

      <div className="flex flex-wrap gap-6 justify-center">
        {ids.length === 0 ? <p>Henüz ilan yok.</p> : ids.map(id => <ListingCard key={id.toString()} id={id} />)}
      </div>
    </div>
  );
};

export default Vitrin;