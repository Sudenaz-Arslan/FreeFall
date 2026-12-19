import "dotenv/config";
import { createPublicClient, createWalletClient, http, webSocket, formatEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { monadTestnet, foundry } from "viem/chains";
import { freefallAbi, TOPIC } from "./abi.js";
import { STRATEGIES, priceAt } from "./strategies.js";
import { agents, stats, say, note, flush } from "./thoughts.js";
// AGENT_CHAIN=local: kendi bilgisayarindaki deneme zinciri (yarn chain)
const chain = process.env.AGENT_CHAIN === "local" ? foundry : monadTestnet;
const MOCK = process.env.MOCK === "1" || !process.env.CONTRACT_ADDRESS;
const fmt = (v) => Number(formatEther(v)).toFixed(4);
const listings = new Map();
const missedAt = [];
const pending = new Set();
let currentBlock = 0n;
const recentMissed = () => missedAt.filter((b) => currentBlock - b <= 30n).length;
for (const s of STRATEGIES)
    agents[s.key] = { key: s.key, emoji: s.emoji, name: s.name, thought: "Hazırlanıyorum...", wins: 0, misses: 0 };
const listingsForPanel = () => [...listings.values()].map((l) => ({
    id: l.id.toString(), name: l.name, sold: l.sold, price: fmt(priceAt(l, currentBlock)),
    startPrice: fmt(l.startPrice), floorPrice: fmt(l.floorPrice),
    blocksLeft: Math.max(0, Number(l.startBlock + l.durationBlocks - currentBlock)),
}));
// Her blokta her ajan icin karar ver
function decide(buy) {
    const market = { block: currentBlock, recentMissed: recentMissed() };
    const open = [...listings.values()].filter((l) => !l.sold);
    for (const s of STRATEGIES) {
        const a = agents[s.key];
        if (open.length === 0) {
            say(a, "Yeni ürün bekliyorum...");
            continue;
        }
        let best;
        for (const l of open) {
            const price = priceAt(l, currentBlock), target = s.target(l, market);
            if (!best || price - target < best.price - best.target)
                best = { l, price, target };
        }
        const { l, price, target } = best;
        const k = `${s.key}:${l.id}`;
        if (pending.has(k)) {
            say(a, `${l.name} için işlem gönderdim, sonucu bekliyorum...`);
            continue;
        }
        if (price <= target) {
            pending.add(k);
            stats.attempts++;
            say(a, `${l.name} ${fmt(price)} MON, hedefim ${fmt(target)}. ŞİMDİ!`, true);
            buy(s, l, price);
        }
        else
            say(a, `${l.name} ${fmt(price)} MON, hedefim ${fmt(target)}, bekliyorum`);
    }
    flush(currentBlock, listingsForPanel());
}
// ---------- Sahte mod ----------
async function runMock() {
    note("🧪 Sahte mod: kontrat adresi yok, her şey bilgisayarında simüle ediliyor.");
    const products = [
        { name: "Çikolatalı pasta", start: 0.1, floor: 0.03, dur: 200 },
        { name: "Kruvasan", start: 0.06, floor: 0.015, dur: 150 },
        { name: "Ekşi mayalı ekmek", start: 0.04, floor: 0.01, dur: 120 },
    ];
    let nextId = 0n;
    const addAll = () => {
        for (const p of products) {
            const id = nextId++;
            listings.set(id, { id, name: p.name, sold: false, startBlock: currentBlock, durationBlocks: BigInt(p.dur),
                startPrice: BigInt(Math.round(p.start * 1e18)), floorPrice: BigInt(Math.round(p.floor * 1e18)) });
            note(`🆕 Yeni ürün: ${p.name} (${p.start} MON'dan başlıyor)`);
        }
    };
    addAll();
    const sell = (l, who) => {
        l.sold = true;
        stats.sold++;
        note(`✅ ${l.name} satıldı: ${who}`);
        const late = Math.floor(Math.random() * 5);
        for (let i = 0; i < late; i++) {
            missedAt.push(currentBlock);
            stats.missed++;
            stats.attempts++;
        }
    };
    setInterval(() => {
        currentBlock++;
        for (const l of listings.values()) {
            if (l.sold)
                continue;
            const frac = Number(priceAt(l, currentBlock) - l.floorPrice) / Number(l.startPrice - l.floorPrice);
            if (Math.random() < 0.002 + 0.02 * (1 - frac) ** 3) {
                stats.attempts++;
                sell(l, "👤 salondan biri");
            }
        }
        decide((s, l, price) => {
            const ms = 400 + Math.random() * 300;
            setTimeout(() => {
                pending.delete(`${s.key}:${l.id}`);
                stats.lastConfirmMs = Math.round(ms);
                const a = agents[s.key];
                if (!l.sold) {
                    a.wins++;
                    sell(l, `${s.emoji} ${s.name}`);
                    say(a, `Aldım! ${l.name}, ${fmt(price)} MON (${(ms / 1000).toFixed(2)} sn)`, true);
                }
                else {
                    a.misses++;
                    missedAt.push(currentBlock);
                    stats.missed++;
                    say(a, `Kaçırdım, ${l.name} başkasına gitti 😤`, true);
                }
            }, ms);
        });
        if ([...listings.values()].every((l) => l.sold || currentBlock - l.startBlock > l.durationBlocks + 20n)) {
            listings.clear();
            addAll();
        }
    }, 300);
}
// ---------- Gercek mod ----------
async function runReal() {
    const address = process.env.CONTRACT_ADDRESS;
    const rpc = process.env.RPC_URL ?? "https://testnet-rpc.monad.xyz";
    const ws = process.env.WS_URL ?? "wss://testnet-rpc.monad.xyz";
    const gas = BigInt(process.env.GAS_LIMIT ?? "200000"); // Monad ucreti gas LIMITI uzerinden alir
    const pub = createPublicClient({ chain, transport: http(rpc) });
    const wsPub = createPublicClient({ chain, transport: webSocket(ws) });
    const wallets = {};
    for (const s of STRATEGIES) {
        const pk = process.env[`AGENT_${s.key.toUpperCase()}_PK`];
        if (!pk) {
            say(agents[s.key], "Cüzdan anahtarı yok (.env), bu tur oynamıyorum.");
            continue;
        }
        const account = privateKeyToAccount(pk);
        const user = process.env[`AGENT_${s.key.toUpperCase()}_USER`] ?? account.address;
        wallets[s.key] = { client: createWalletClient({ account, chain, transport: http(rpc) }), user };
        note(`${s.emoji} ${s.name} cüzdanı: ${account.address}`);
    }
    const refresh = async () => {
        const count = await pub.readContract({ address, abi: freefallAbi, functionName: "listingCount" });
        for (let i = 0n; i < count; i++) {
            const old = listings.get(i);
            if (old?.sold)
                continue;
            const [, name, startPrice, floorPrice, startBlock, durationBlocks, sold] = await pub.readContract({ address, abi: freefallAbi, functionName: "listings", args: [i] });
            if (!old)
                note(`🆕 Yeni ürün: ${name} (${fmt(startPrice)} MON'dan başlıyor)`);
            listings.set(i, { id: i, name, startPrice, floorPrice, startBlock, durationBlocks, sold });
        }
    };
    currentBlock = await pub.getBlockNumber();
    let processed = currentBlock;
    await refresh();
    note(`🔗 ${chain.name} ağına bağlandım. Kontrat: ${address}, blok: ${currentBlock}`);
    const buy = async (s, l, price) => {
        const w = wallets[s.key], a = agents[s.key], key = `${s.key}:${l.id}`;
        if (!w) {
            pending.delete(key);
            return;
        }
        const t0 = Date.now();
        try {
            const hash = await w.client.writeContract({ address, abi: freefallAbi, functionName: "buyFor", args: [l.id, w.user], gas, chain, account: w.client.account });
            const receipt = await pub.waitForTransactionReceipt({ hash, pollingInterval: 200 });
            const ms = Date.now() - t0;
            stats.lastConfirmMs = ms;
            const won = receipt.status === "success" && receipt.logs.some((g) => g.topics[0] === TOPIC.Sold);
            if (won) {
                a.wins++;
                say(a, `Aldım! ${l.name}, ~${fmt(price)} MON (${(ms / 1000).toFixed(2)} sn) tx: ${hash}`, true);
            }
            else {
                a.misses++;
                say(a, `Kaçırdım, ${l.name} başkasına gitti 😤 (${(ms / 1000).toFixed(2)} sn)`, true);
            }
        }
        catch (e) {
            a.misses++;
            say(a, `İşlem reddedildi: ${e.message.split("\n")[0]}`, true);
        }
        finally {
            pending.delete(key);
        }
    };
    let busy = false;
    const onBlock = async (n) => {
        if (busy || n <= currentBlock) {
            if (n > currentBlock)
                currentBlock = n;
            return;
        }
        busy = true;
        try {
            currentBlock = n;
            const logs = await pub.getLogs({ address, fromBlock: processed + 1n, toBlock: n });
            processed = n;
            let changed = false;
            for (const g of logs) {
                if (g.topics[0] === TOPIC.Missed) {
                    missedAt.push(g.blockNumber ?? n);
                    stats.missed++;
                    stats.attempts++;
                }
                if (g.topics[0] === TOPIC.Sold) {
                    stats.sold++;
                    changed = true;
                }
                if (g.topics[0] === TOPIC.Listed)
                    changed = true;
            }
            if (changed)
                await refresh();
            decide((s, l, p) => { void buy(s, l, p); });
        }
        catch (e) {
            console.error("Blok işlenemedi:", e.message.split("\n")[0]);
        }
        finally {
            busy = false;
        }
    };
    try {
        wsPub.watchBlockNumber({ onBlockNumber: onBlock, onError: (e) => console.error("WS hatası:", e.message) });
    }
    catch {
        note("WebSocket açılamadı, 300 ms'de bir yokluyorum.");
        pub.watchBlockNumber({ onBlockNumber: onBlock, pollingInterval: 300 });
    }
}
(MOCK ? runMock() : runReal()).catch((e) => { console.error(e); process.exit(1); });
