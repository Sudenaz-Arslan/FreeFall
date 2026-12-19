import "dotenv/config";
import { createPublicClient, http, formatEther } from "viem";
import { monadTestnet } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
const c = createPublicClient({ chain: monadTestnet, transport: http(process.env.RPC_URL) });
for (const k of ["SABIRSIZ", "CIMRI", "AKILLI"]) {
  const a = privateKeyToAccount(process.env[`AGENT_${k}_PK`] as `0x${string}`).address;
  console.log(k, a, formatEther(await c.getBalance({ address: a })), "MON");
}
