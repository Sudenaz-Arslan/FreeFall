"use client";

import { useState } from "react";
import { formatEther, parseEther } from "viem";
import { useAccount, useBlockNumber } from "wagmi";
import { RainbowKitCustomConnectButton } from "~~/components/scaffold-eth";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import { foodEmoji, foodTint } from "~~/utils/foodEmoji";

const TextField = "input" as const;

const priceAt = (start: bigint, floor: bigint, startBlock: bigint, duration: bigint, block: bigint) => {
  if (block <= startBlock) return start;
  const elapsed = block - startBlock;
  if (elapsed >= duration) return floor;
  return start - ((start - floor) * elapsed) / duration;
};

type CardProps = {
  id: bigint;
  block?: bigint;
  me?: string;
  myBalance?: bigint;
  refetchBalance: () => Promise<unknown>;
};

const ListingCard = ({ id, block, me, myBalance, refetchBalance }: CardProps) => {
  const [msg, setMsg] = useState("");
  const [step, setStep] = useState("");
  const { data: listing, refetch } = useScaffoldReadContract({
    contractName: "Freefall",
    functionName: "listings",
    args: [id],
    watch: false,
    query: { refetchInterval: 5000 },
  });
  const { writeContractAsync, isPending } = useScaffoldWriteContract({ contractName: "Freefall" });

  if (!listing || block === undefined)
    return <div className="h-72 w-80 animate-pulse rounded-2xl border border-white/10 bg-white/5" />;

  const [, name, startPrice, floorPrice, startBlock, duration, sold, buyer, soldPrice] = listing;
  const price = sold ? soldPrice : priceAt(startPrice, floorPrice, startBlock, duration, block);
  const range = Number(startPrice - floorPrice);
  const left = range > 0 ? Math.max(0, Math.min(100, (Number(price - floorPrice) / range) * 100)) : 0;
  const blocksLeft = Math.max(0, Number(startBlock + duration - block));
  const discount = startPrice > 0n ? Math.round(Number(((startPrice - price) * 100n) / startPrice)) : 0;
  const enough = myBalance !== undefined && myBalance >= price;
  const mine = buyer.toLowerCase() === me?.toLowerCase();

  // Ajansız alım: bakiye yetmiyorsa önce eksik kadar yükle, sonra al
  const buy = async () => {
    setMsg("");
    try {
      if (!enough) {
        setStep("1/2 bakiye yükleniyor...");
        await writeContractAsync({ functionName: "deposit", value: price + price / 5n });
        await refetchBalance();
      }
      setStep(enough ? "Alınıyor..." : "2/2 alınıyor...");
      await writeContractAsync({ functionName: "buy", args: [id] });
      const { data: l } = await refetch();
      setMsg(l?.[7]?.toLowerCase() === me?.toLowerCase() ? "🎉 Kaptın!" : "😅 Kaçırdın, biri senden hızlıydı!");
      await refetchBalance();
    } catch (e) {
      console.error(e);
    } finally {
      setStep("");
    }
  };

  return (
    <div
      className={`relative w-80 overflow-hidden rounded-2xl border bg-gradient-to-br p-6 shadow-xl transition hover:-translate-y-1 ${foodTint(
        name,
      )} ${sold ? "border-green-400/40 opacity-80" : "border-white/15"}`}
    >
      {!sold && discount > 0 && (
        <div className="absolute right-3 top-3 rounded-full bg-red-500 px-2.5 py-1 text-xs font-black text-white">
          %{discount} İNDİRİM
        </div>
      )}
      <div className="text-6xl">{foodEmoji(name)}</div>
      <h3 className="mt-2 text-2xl font-bold">{name}</h3>
      <p className={`my-3 font-mono text-4xl font-black ${sold ? "text-green-400" : "text-amber-300"}`}>
        {Number(formatEther(price)).toFixed(4)} <span className="text-lg">MON</span>
      </p>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/40">
        <div
          className="h-full rounded-full bg-gradient-to-r from-green-400 via-amber-400 to-red-500 transition-all"
          style={{ width: `${left}%` }}
        />
      </div>
      <p className="mt-2 text-xs opacity-70">
        {formatEther(startPrice)} → {formatEther(floorPrice)} MON
        {!sold && ` · ⏳ ${blocksLeft} blok (~${Math.ceil(blocksLeft * 0.3)} sn)`}
      </p>
      {sold ? (
        <div className="mt-4 rounded-xl bg-green-500/15 p-3 text-center font-bold text-green-300">
          ✅ Satıldı, çöpe gitmedi! {mine && "Alan: sen 🎉"}
          {!mine && <div className="mt-1 break-all text-[10px] font-normal opacity-60">{buyer}</div>}
        </div>
      ) : me ? (
        <button
          className="btn mt-4 w-full border-0 bg-gradient-to-r from-amber-400 to-orange-500 text-lg text-black hover:brightness-110"
          disabled={isPending}
          onClick={buy}
        >
          {step || (enough ? "⚡ Kapış!" : "💳 Öde ve kapış")}
        </button>
      ) : (
        <div className="mt-4 text-center text-sm opacity-70">Almak için cüzdanını bağla</div>
      )}
      {msg && <p className="mt-2 text-center font-bold">{msg}</p>}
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
    query: { refetchInterval: 5000 },
  });
  const { data: myBalance, refetch: refetchBalance } = useScaffoldReadContract({
    contractName: "Freefall",
    functionName: "balance",
    args: [address],
    watch: false,
    query: { refetchInterval: 10000 },
  });
  const { writeContractAsync, isPending } = useScaffoldWriteContract({ contractName: "Freefall" });

  const ids = Array.from({ length: Number(count ?? 0n) }, (_, i) => BigInt(i))
    .reverse()
    .slice(0, 3);

  return (
    <div className="flex min-h-screen flex-col items-center gap-6 bg-gradient-to-b from-[#120d24] via-[#0d0d14] to-[#1a0f2e] p-8">
      <div className="text-center">
        <div className="text-5xl">🥐 🍰 🍞 🥯 🍪</div>
        <h1 className="mt-3 text-5xl font-black">
          <span className="bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent">Vitrin</span>
        </h1>
        <p className="opacity-70">Fiyat her blokta düşer. Sen mi önce kaparsın, ajanlar mı?</p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-5 py-3">
        <span className="text-sm">
          👛 Kontrat bakiyem: <b>{myBalance !== undefined ? Number(formatEther(myBalance)).toFixed(3) : "-"} MON</b>
        </span>
        {address ? (
          <>
            <TextField
              className="input input-bordered input-sm w-20"
              value={amount}
              onChange={e => setAmount(e.target.value)}
            />
            <button
              className="btn btn-sm btn-outline"
              disabled={isPending}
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
          </>
        ) : (
          <RainbowKitCustomConnectButton />
        )}
        <span className="rounded-lg bg-violet-500/20 px-2 py-1 text-xs text-violet-200">
          🧊 Blok #{block?.toString() ?? "-"}
        </span>
      </div>
      <p className="-mt-3 text-xs opacity-60">
        Ajanın yok mu? Sorun değil: bakiyen yetmezse &quot;Öde ve kapış&quot; önce eksik kadar yükler, sonra alır.
      </p>

      <div className="flex flex-wrap justify-center gap-6">
        {count === undefined ? (
          <p className="opacity-60">Ürünler yükleniyor...</p>
        ) : ids.length === 0 ? (
          <p>🧺 Henüz ilan yok. Fırın sayfasından ilk ürünü ekle!</p>
        ) : (
          ids.map(id => (
            <ListingCard
              key={id.toString()}
              id={id}
              block={block}
              me={address}
              myBalance={myBalance}
              refetchBalance={refetchBalance}
            />
          ))
        )}
      </div>
    </div>
  );
};

export default Vitrin;
