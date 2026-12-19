import { parseAbi, toEventSelector } from "viem";
// Ortak sozlesmedeki Freefall arayuzu
export const freefallAbi = parseAbi([
    "function listingCount() view returns (uint256)",
    "function listings(uint256 id) view returns (address seller, string name, uint256 startPrice, uint256 floorPrice, uint256 startBlock, uint256 durationBlocks, bool sold, address buyer, uint256 soldPrice)",
    "function currentPrice(uint256 id) view returns (uint256)",
    "function buyFor(uint256 id, address user)",
    "function deposit() payable",
    "function setAgent(address agent, uint256 perItemLimit, uint256 totalLimit)",
]);
export const TOPIC = {
    Listed: toEventSelector("Listed(uint256,address,string,uint256,uint256,uint256,uint256)"),
    Sold: toEventSelector("Sold(uint256,address,uint256,bool)"),
    Missed: toEventSelector("Missed(uint256,address)"),
};
