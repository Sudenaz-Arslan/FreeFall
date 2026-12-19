//SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract Freefall {
    event Listed(
        uint256 indexed id,
        address seller,
        string name,
        uint256 startPrice,
        uint256 floorPrice,
        uint256 startBlock,
        uint256 durationBlocks
    );
    event Sold(uint256 indexed id, address buyer, uint256 price, bool byAgent);
    event Missed(uint256 indexed id, address trier);

    struct Listing {
        address seller;
        string name;
        uint256 startPrice;
        uint256 floorPrice;
        uint256 startBlock;
        uint256 durationBlocks;
        bool sold;
        address buyer;
        uint256 soldPrice;
    }

    struct AgentLimit {
        uint256 perItem;
        uint256 total;
        uint256 spent;
    }

    uint256 public listingCount;
    mapping(uint256 => Listing) public listings;
    mapping(address => uint256) public balance;
    // kullanici => ajan => limit
    mapping(address => mapping(address => AgentLimit)) public agentLimits;

    function createListing(
        string calldata name,
        uint256 startPrice,
        uint256 floorPrice,
        uint256 durationBlocks
    ) external returns (uint256 id) {
        require(startPrice > floorPrice, "start must be above floor");
        require(durationBlocks > 0, "duration must be > 0");

        id = listingCount;
        listingCount++;

        listings[id] = Listing({
            seller: msg.sender,
            name: name,
            startPrice: startPrice,
            floorPrice: floorPrice,
            startBlock: block.number,
            durationBlocks: durationBlocks,
            sold: false,
            buyer: address(0),
            soldPrice: 0
        });

        emit Listed(id, msg.sender, name, startPrice, floorPrice, block.number, durationBlocks);
    }

    function currentPrice(uint256 id) public view returns (uint256) {
        require(id < listingCount, "no such listing");
        Listing storage l = listings[id];

        if (l.sold) return l.soldPrice;

        uint256 elapsed = block.number - l.startBlock;
        if (elapsed >= l.durationBlocks) return l.floorPrice;

        return l.startPrice - ((l.startPrice - l.floorPrice) * elapsed) / l.durationBlocks;
    }

    function deposit() external payable {
        require(msg.value > 0, "send some MON");
        balance[msg.sender] += msg.value;
    }

    function withdraw(uint256 amount) external {
        require(balance[msg.sender] >= amount, "not enough balance");
        balance[msg.sender] -= amount;
        (bool ok, ) = payable(msg.sender).call{ value: amount }("");
        require(ok, "transfer failed");
    }

    function buy(uint256 id) external {
        _buy(id, msg.sender, msg.sender, false);
    }

    function setAgent(address agent, uint256 perItemLimit, uint256 totalLimit) external {
        agentLimits[msg.sender][agent] = AgentLimit({ perItem: perItemLimit, total: totalLimit, spent: 0 });
    }

    function buyFor(uint256 id, address user) external {
        require(id < listingCount, "no such listing");

        // Satilmissa limit kontrolu yapma, _buy Missed olayini yayar
        if (!listings[id].sold) {
            uint256 price = currentPrice(id);
            AgentLimit storage lim = agentLimits[user][msg.sender];
            require(price <= lim.perItem, "over per-item limit");
            require(lim.spent + price <= lim.total, "over total limit");
            lim.spent += price;
        }

        _buy(id, user, msg.sender, true);
    }

    function _buy(uint256 id, address payer, address trier, bool byAgent) internal {
        require(id < listingCount, "no such listing");
        Listing storage l = listings[id];

        if (l.sold) {
            emit Missed(id, trier);
            return;
        }

        uint256 price = currentPrice(id);
        require(balance[payer] >= price, "not enough balance");

        balance[payer] -= price;
        balance[l.seller] += price;

        l.sold = true;
        l.buyer = payer;
        l.soldPrice = price;

        emit Sold(id, payer, price, byAgent);
    }
}
