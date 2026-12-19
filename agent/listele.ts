import "dotenv/config";
import { createPublicClient, createWalletClient, http, parseEther, parseAbi, type Hex, type Address } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { monadTestnet } from "viem/chains";

const [name = "Çikolatalı pasta", start = "0.1", floor = "0.03", blocks = "200"] = process.argv.slice(2);
const abi = parseAbi(["function createListing(string name, uint256 startPrice, uint256 floorPrice, uint256 durationBlocks) returns (uint256)"]);
const rpc = process.env.RPC_URL ?? "https://rpc-testnet.monadinfra.com";
const pk = (process.env.SELLER_PK ?? process.env.AGENT_AKILLI_PK) as Hex;
const account = privateKeyToAccount(pk);
const pub = createPublicClient({ chain: monadTestnet, transport: http(rpc) });
const wallet = createWalletClient({ account, chain: monadTestnet, transport: http(rpc) });
const hash = await wallet.writeContract({
  address: process.env.CONTRACT_ADDRESS as Address, abi, functionName: "createListing",
  args: [name, parseEther(start), parseEther(floor), BigInt(blocks)], gas: 300000n,
});
const r = await pub.waitForTransactionReceipt({ hash, pollingInterval: 300 });
console.log(r.status === "success" ? `Ürün eklendi: ${name} (${start} -> ${floor} MON, ${blocks} blok) tx: ${hash}` : `Başarısız: ${hash}`);
