import "dotenv/config";
import { createPublicClient, createWalletClient, http, parseEther, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { monadTestnet, foundry } from "viem/chains";
import { freefallAbi } from "./abi.js";
import { STRATEGIES } from "./strategies.js";

// Her ajan butcesini kontrata yatirir ve kendini ajan olarak yetkilendirir
const chain = process.env.AGENT_CHAIN === "local" ? foundry : monadTestnet;
const address = process.env.CONTRACT_ADDRESS as Address;
const rpc = process.env.RPC_URL ?? "https://testnet-rpc.monad.xyz";
const budget = parseEther(process.env.AGENT_BUDGET_MON ?? "0.3");
const perItem = parseEther(process.env.AGENT_PER_ITEM_MON ?? "0.1");
const pub = createPublicClient({ chain, transport: http(rpc) });

for (const s of STRATEGIES) {
  const pk = process.env[`AGENT_${s.key.toUpperCase()}_PK`] as Hex | undefined;
  if (!pk) continue;
  const account = privateKeyToAccount(pk);
  const w = createWalletClient({ account, chain, transport: http(rpc) });
  console.log(`${s.emoji} ${s.name} (${account.address}) butce yatiriyor...`);
  let h = await w.writeContract({ address, abi: freefallAbi, functionName: "deposit", value: budget, gas: 100000n });
  await pub.waitForTransactionReceipt({ hash: h });
  h = await w.writeContract({ address, abi: freefallAbi, functionName: "setAgent", args: [account.address, perItem, budget], gas: 100000n });
  await pub.waitForTransactionReceipt({ hash: h });
  console.log("   ✓ hazir");
}
