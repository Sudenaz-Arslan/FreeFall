import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { createPublicClient, createWalletClient, formatEther, http, parseAbi, parseEther, webSocket, } from "viem";
import { privateKeyToAccount } from "viem/accounts";
dotenv.config();
const USE_MOCK = process.env.USE_MOCK !== "false";
const RPC_URL = process.env.RPC_URL || "https://testnet-rpc.monad.xyz";
const WS_URL = process.env.WS_URL || "wss://testnet-rpc.monad.xyz";
const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS;
const USER_ADDRESS = process.env.USER_ADDRESS;
const FIXED_GAS_LIMIT = BigInt(process.env.FIXED_GAS_LIMIT || "250000");
const THOUGHTS_FILE = path.join(__dirname, "thoughts.json");
// Ortak sözleşmedeki ABI
const FREEFALL_ABI = parseAbi([
    "function listingCount() view returns (uint256)",
    "function listings(uint256 id) view returns (address seller, string name, uint256 startPrice, uint256 floorPrice, uint256 startBlock, uint256 durationBlocks, bool sold, address buyer, uint256 soldPrice)",
    "function currentPrice(uint256 id) view returns (uint256)",
    "function buyFor(uint256 id, address user)",
    "event Missed(uint256 indexed id, address indexed trier)",
]);
// 3 ajanın karar mantığı
function decideTarget(agent, listing, currentBlock, recentMissed) {
    const range = listing.startPrice - listing.floorPrice;
    if (agent === "sabirsiz") {
        // Başlangıçtan %30 düşünce alır
        return listing.startPrice - (range * 30n) / 100n;
    }
    if (agent === "cimri") {
        // Tabana %10 yaklaşınca alır
        return listing.floorPrice + (range * 10n) / 100n;
    }
    // akilli: kalan süre azaldıkça ve son Missed sayısı arttıkça hedefi yükseltir
    const elapsed = currentBlock > listing.startBlock ? currentBlock - listing.startBlock : 0n;
    const remainingRatio = elapsed >= listing.durationBlocks
        ? 0
        : Number(listing.durationBlocks - elapsed) / Number(listing.durationBlocks);
    const baseTarget = Number(listing.floorPrice) + Number(range) * 0.35;
    const urgencyBoost = (1 - remainingRatio) * Number(range) * 0.35;
    const competitionBoost = Math.min(recentMissed, 5) * Number(range) * 0.06;
    const finalTarget = Math.min(Number(listing.startPrice), baseTarget + urgencyBoost + competitionBoost);
    return BigInt(Math.floor(finalTarget));
}
function formatMon(wei) {
    return Number(formatEther(wei)).toFixed(4);
}
function saveThoughts(thoughts) {
    fs.writeFileSync(THOUGHTS_FILE, JSON.stringify(thoughts, null, 2), "utf-8");
}
// --- MOCK MOD (Kontrat henüz deploy edilmediği için) ---
function runMock() {
    console.log("🧪 Freefall Ajanları MOCK modda başlatıldı...\n");
    const startPrice = parseEther("0.1");
    const floorPrice = parseEther("0.03");
    const durationBlocks = 40n;
    const startBlock = 1000n;
    let block = startBlock;
    let sold = false;
    let recentMissed = 0;
    const timer = setInterval(() => {
        if (sold || block > startBlock + durationBlocks + 2n) {
            console.log("\n🏁 Mock simülasyon bitti. Tekrar başlatmak için scripti yeniden çalıştırabilirsin.");
            clearInterval(timer);
            return;
        }
        const elapsed = block - startBlock;
        const currentPrice = elapsed >= durationBlocks
            ? floorPrice
            : startPrice - ((startPrice - floorPrice) * elapsed) / durationBlocks;
        const listing = {
            id: 1,
            name: "Çilekli Yaş Pasta (Mock)",
            startPrice,
            floorPrice,
            startBlock,
            durationBlocks,
            sold,
        };
        // Rastgele rekabet (Missed) simülasyonu
        if (elapsed > 5n && Math.random() > 0.6)
            recentMissed++;
        const agents = [
            { id: "sabirsiz", emoji: "🐇" },
            { id: "cimri", emoji: "🐢" },
            { id: "akilli", emoji: "🦊" },
        ];
        const thoughts = [];
        for (const a of agents) {
            const target = decideTarget(a.id, listing, block, recentMissed);
            const shouldBuy = !sold && currentPrice <= target;
            let action = "bekliyor";
            let message = `Fiyat ${formatMon(currentPrice)} MON, hedefim ${formatMon(target)} MON, bekliyorum.`;
            if (shouldBuy) {
                sold = true;
                action = "aldi";
                message = `KAPIŞ! Fiyat ${formatMon(currentPrice)} MON (hedefim ${formatMon(target)} MON) -> buyFor gönderildi!`;
            }
            else if (sold) {
                action = "kacirdi";
                message = `Geç kaldım! Ürün satıldı (Missed).`;
            }
            const thought = {
                agent: a.id,
                emoji: a.emoji,
                block: Number(block),
                listingId: 1,
                itemName: listing.name,
                price: formatMon(currentPrice),
                target: formatMon(target),
                message,
                action,
                updatedAt: new Date().toISOString(),
            };
            thoughts.push(thought);
            console.log(`[Blok ${block}] ${a.emoji} ${a.id.toUpperCase()}: ${message}`);
        }
        console.log("---");
        saveThoughts(thoughts);
        block++;
    }, 600);
}
// --- GERÇEK MOD (Monad Testnet) ---
async function runReal() {
    if (!CONTRACT_ADDRESS || !USER_ADDRESS) {
        throw new Error(".env içinde CONTRACT_ADDRESS ve USER_ADDRESS tanımlı olmalı!");
    }
    console.log("🚀 Freefall Ajanları Monad Testnet modunda başlatıldı...");
    const monadTestnet = {
        id: 10143,
        name: "Monad Testnet",
        nativeCurrency: { name: "MON", symbol: "MON", decimals: 18 },
        rpcUrls: { default: { http: [RPC_URL], webSocket: [WS_URL] } },
    };
    const publicClient = createPublicClient({
        chain: monadTestnet,
        transport: webSocket(WS_URL),
    });
    const httpClient = createPublicClient({
        chain: monadTestnet,
        transport: http(RPC_URL),
    });
    const agentConfigs = [
        { id: "sabirsiz", emoji: "🐇", pk: process.env.AGENT_IMPATIENT_PK },
        { id: "cimri", emoji: "🐢", pk: process.env.AGENT_STINGY_PK },
        { id: "akilli", emoji: "🦊", pk: process.env.AGENT_SMART_PK },
    ];
    const wallets = agentConfigs
        .filter((a) => a.pk && a.pk.startsWith("0x"))
        .map((a) => {
        const account = privateKeyToAccount(a.pk);
        return {
            ...a,
            account,
            client: createWalletClient({
                account,
                chain: monadTestnet,
                transport: http(RPC_URL),
            }),
        };
    });
    let recentMissed = 0;
    // Missed event'lerini dinle
    publicClient.watchContractEvent({
        address: CONTRACT_ADDRESS,
        abi: FREEFALL_ABI,
        eventName: "Missed",
        onLogs: (logs) => {
            recentMissed += logs.length;
        },
    });
    // Her yeni blokta çalış
    publicClient.watchBlockNumber({
        onBlockNumber: async (blockNumber) => {
            try {
                const count = (await httpClient.readContract({
                    address: CONTRACT_ADDRESS,
                    abi: FREEFALL_ABI,
                    functionName: "listingCount",
                }));
                const thoughts = [];
                for (let id = 1n; id <= count; id++) {
                    const [seller, name, startPrice, floorPrice, startBlock, durationBlocks, sold] = (await httpClient.readContract({
                        address: CONTRACT_ADDRESS,
                        abi: FREEFALL_ABI,
                        functionName: "listings",
                        args: [id],
                    }));
                    if (sold)
                        continue;
                    const currentPrice = (await httpClient.readContract({
                        address: CONTRACT_ADDRESS,
                        abi: FREEFALL_ABI,
                        functionName: "currentPrice",
                        args: [id],
                    }));
                    const listing = {
                        id: Number(id),
                        name,
                        startPrice,
                        floorPrice,
                        startBlock,
                        durationBlocks,
                        sold,
                    };
                    for (const w of wallets) {
                        const target = decideTarget(w.id, listing, blockNumber, recentMissed);
                        let action = "bekliyor";
                        let message = `Fiyat ${formatMon(currentPrice)} MON, hedefim ${formatMon(target)} MON, bekliyorum.`;
                        if (currentPrice <= target) {
                            action = "satin_aliyor";
                            message = `Tetiklendi! ${formatMon(currentPrice)} MON'dan buyFor gönderiliyor...`;
                            try {
                                const hash = await w.client.writeContract({
                                    address: CONTRACT_ADDRESS,
                                    abi: FREEFALL_ABI,
                                    functionName: "buyFor",
                                    args: [id, USER_ADDRESS],
                                    gas: FIXED_GAS_LIMIT,
                                });
                                action = "aldi";
                                message = `buyFor gönderildi! Tx: ${hash.slice(0, 10)}...`;
                            }
                            catch (err) {
                                action = "kacirdi";
                                message = `Alım başarısız: ${err?.shortMessage || "limit/satildi"}`;
                            }
                        }
                        const thought = {
                            agent: w.id,
                            emoji: w.emoji,
                            block: Number(blockNumber),
                            listingId: Number(id),
                            itemName: name,
                            price: formatMon(currentPrice),
                            target: formatMon(target),
                            message,
                            action,
                            updatedAt: new Date().toISOString(),
                        };
                        thoughts.push(thought);
                        console.log(`[Blok ${blockNumber}] ${w.emoji} ${w.id.toUpperCase()}: ${message}`);
                    }
                }
                if (thoughts.length > 0)
                    saveThoughts(thoughts);
            }
            catch (e) {
                console.error("Blok okuma hatası:", e);
            }
        },
    });
}
if (USE_MOCK) {
    runMock();
}
else {
    runReal().catch(console.error);
}
