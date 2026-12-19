import "dotenv/config";
import { createPublicClient, http, formatEther, parseAbi, type Address, type Hex } from "viem";
import { monadTestnet } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
const abi = parseAbi([
  "function balance(address) view returns (uint256)",
  "function agentLimits(address, address) view returns (uint256 perItem, uint256 total, uint256 spent)",
]);
const c = createPublicClient({ chain: monadTestnet, transport: http(process.env.RPC_URL) });
const address = process.env.CONTRACT_ADDRESS as Address;
for (const k of ["SABIRSIZ", "CIMRI", "AKILLI"]) {
  const agent = privateKeyToAccount(process.env[`AGENT_${k}_PK`] as Hex).address;
  const user = (process.env[`AGENT_${k}_USER`] ?? agent) as Address;
  const [perItem, total, spent] = await c.readContract({ address, abi, functionName: "agentLimits", args: [user, agent] });
  const bal = await c.readContract({ address, abi, functionName: "balance", args: [user] });
  console.log(`${k}: kullanıcı ${user.slice(0, 8)}… kontrat bakiyesi ${formatEther(bal)} MON | limit ürün başı ${formatEther(perItem)}, toplam ${formatEther(total)}, harcanan ${formatEther(spent)}`);
}
