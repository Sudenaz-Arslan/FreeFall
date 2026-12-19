"use client";

import { useState } from "react";
import { formatEther, parseEther } from "viem";
import { useAccount, useBlockNumber } from "wagmi";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";

const TextField = "input" as const;

const priceAt = (start: bigint, floor: bigint, startBlock: bigint, duration: bigint, block: bigint) => {
  if (block <= startBlock) return start;
  const elapsed = block - startBlock;
  if (elapsed >= duration) return floor;
  return start - ((start - floor) * elapsed) / duration;
};

const ListingCard = ({ id, block, me }: { id: bigint; block?: bigint; me?: string }) => {
  const [msg, setMsg] = useState("");
  const { data: listing, refetch } = useScaffoldReadContract({
    contractName: "Freefall",
    functionName: "listings",
    args: [id],
    watch: false,
    query: { refetchInterval: 3000 },
  });
  const { writeContractAsync, isPending } = useScaffoldWriteContract({ contractName: "Freefall" });

  if (!listing || block === undefined) return <div className="card bg-base-100 p-6 shadow w-80">Yükleniyor...</div>;

  const [, name, startPrice, floorPrice, startBlock, duration, sold, buyer, soldPrice] = listing;
  const price = sold ? soldPrice : priceAt(startPrice, floorPrice, startBlock, duration, block);
  const range = Number(startPrice - floorPrice);
  const left = range > 0 ? Math.max(0, Math.min(100, (Number(price - floorPrice) / range) * 100)) : 0;
  const blocksLeft = Math.max(0, Number(startBlock + duration - block));

  const buy = async () => {
    setMsg("");
    try {
      await writeContractAsync({ functionName: "buy", args: [id] });
      const { data: l } = await refetch();
      setMsg(l?.[7]?.toLowerCase() === me?.toLowerCase() ? "🎉 Kaptın!" : "😅 Kaçırdın, biri senden hızlıydı!");
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="card bg-base-100 shadow-xl p-6 w-80">
      <h3 className="text-2xl font-bold">{name}</h3>
      <p className={`text-4xl font-mono my-4 ${sold ? "text-success" : "text-warning"}`}>
        {Number(formatEther(price)).toFixed(4)} MON
      </p>
      <progress className="progress progress-warning w-full" value={left} max="100"></progress>
      <p className="text-xs opacity-60 mt-1">
        Başlangıç {formatEther(startPrice)} · Taban {formatEther(floorPrice)}
        {!sold && ` · ${blocksLeft} blok kaldı`}
      </p>
      {sold ? (
        <>
          <div className="mt-4 badge badge-success badge-lg">Satıldı</div>
          <p className="text-xs mt-2 break-all opacity-60">
            Alıcı: {buyer.toLowerCase() === me?.toLowerCase() ? "sen 🎉" : buyer}
          </p>
        </>
      ) : (
        <button className="btn btn-warning mt-4" disabled={isPending || !me} onClick={buy}>
          {!me ? "Önce cüzdanını bağla" : isPending ? "Gönderiliyor..." : "Kapış!"}
        </button>
      )}
      {msg && <p className="mt-2 font-bold">{msg}</p>}
    </div>
  );
};

const Vitrin = () => {
  const { address } = useAccount();
  const [amount, setAmount] = useState("0.2");

  const { data: block } = useBlockNumber({ query: { refetchInterval: 1000 } });
  const { data: count } = useScaffoldReadContract({
    contractName: "Freefall",
    functionName: "listingCount",
    watch: false,
    query: { refetchInterval: 3000 },
  });
  const { data: myBalance, refetch: refetchBalance } = useScaffoldReadContract({
    contractName: "Freefall",
    functionName: "balance",
    args: [address],
    watch: false,
    query: { refetchInterval: 5000 },
  });
  const { writeContractAsync, isPending } = useScaffoldWriteContract({ contractName: "Freefall" });

  const ids = Array.from({ length: Number(count ?? 0n) }, (_, i) => BigInt(i))
    .reverse()
    .slice(0, 6);

  return (
    <div className="p-8 flex flex-col items-center gap-6">
      <h1 className="text-4xl font-bold">🛒 Vitrin</h1>
      <p className="opacity-70">Fiyat her blokta düşer. Sen mi önce kaparsın, ajanlar mı?</p>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <span>Kontrat bakiyem: {myBalance !== undefined ? Number(formatEther(myBalance)).toFixed(3) : "-"} MON</span>
        <TextField className="input input-bordered w-24" value={amount} onChange={e => setAmount(e.target.value)} />
        <button
          className="btn btn-secondary"
          disabled={isPending || !address}
          onClick={async () => {
            try {
              await writeContractAsync({ functionName: "deposit", value: parseEther(amount) });
              await refetchBalance();
            } catch (e) {
              console.error(e);
            }
          }}
        >
          Yükle
        </button>
      </div>
      <p className="text-xs opacity-60">
        Satın almak için önce kontrata bakiye yükle. Blok #{block?.toString() ?? "-"}
      </p>

      <div className="flex flex-wrap gap-6 justify-center">
        {ids.length === 0 ? (
          <p>Henüz ilan yok.</p>
        ) : (
          ids.map(id => <ListingCard key={id.toString()} id={id} block={block} me={address} />)
        )}
      </div>
    </div>
  );
};

export default Vitrin;
