// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "forge-std/Test.sol";
import "../contracts/Freefall.sol";

contract FreefallTest is Test {
    Freefall ff;
    address seller = makeAddr("seller");
    address user = makeAddr("user");
    address agent = makeAddr("agent");
    address human = makeAddr("human");

    event Sold(uint256 indexed id, address buyer, uint256 price, bool byAgent);
    event Missed(uint256 indexed id, address trier);

    function setUp() public {
        ff = new Freefall();
        vm.deal(user, 10 ether);
        vm.deal(human, 10 ether);
        vm.prank(seller);
        ff.createListing("Pasta", 0.1 ether, 0.03 ether, 100);
    }

    function test_PriceDropsPerBlock() public {
        assertEq(ff.currentPrice(0), 0.1 ether);
        vm.roll(block.number + 50);
        assertEq(ff.currentPrice(0), 0.065 ether);
        vm.roll(block.number + 500);
        assertEq(ff.currentPrice(0), 0.03 ether);
    }

    function test_RejectsBadListing() public {
        vm.expectRevert("start must be above floor");
        ff.createListing("x", 1, 1, 10);
        vm.expectRevert("duration must be > 0");
        ff.createListing("x", 2, 1, 0);
    }

    function test_HumanBuyNeedsDeposit() public {
        vm.prank(human);
        vm.expectRevert("not enough balance");
        ff.buy(0);
        vm.prank(human);
        ff.deposit{ value: 0.2 ether }();
        vm.prank(human);
        ff.buy(0);
        (, , , , , , bool sold, address buyer, uint256 soldPrice) = ff.listings(0);
        assertTrue(sold);
        assertEq(buyer, human);
        assertEq(soldPrice, 0.1 ether);
        assertEq(ff.balance(seller), 0.1 ether);
        assertEq(ff.balance(human), 0.1 ether);
    }

    function test_AgentBuysForUserWithinLimits() public {
        vm.startPrank(user);
        ff.deposit{ value: 0.3 ether }();
        ff.setAgent(agent, 0.08 ether, 0.2 ether);
        vm.stopPrank();

        vm.prank(agent);
        vm.expectRevert("over per-item limit");
        ff.buyFor(0, user);

        vm.roll(block.number + 40);
        vm.expectEmit(true, false, false, true);
        emit Sold(0, user, 0.072 ether, true);
        vm.prank(agent);
        ff.buyFor(0, user);
        (, uint256 total, uint256 spent) = ff.agentLimits(user, agent);
        assertEq(total, 0.2 ether);
        assertEq(spent, 0.072 ether);
        assertEq(ff.balance(user), 0.3 ether - 0.072 ether);
    }

    function test_TotalLimitEnforced() public {
        vm.startPrank(user);
        ff.deposit{ value: 1 ether }();
        ff.setAgent(agent, 0.1 ether, 0.05 ether);
        vm.stopPrank();
        vm.prank(agent);
        vm.expectRevert("over total limit");
        ff.buyFor(0, user);
    }

    function test_UnauthorizedAgentCannotSpend() public {
        vm.prank(user);
        ff.deposit{ value: 1 ether }();
        vm.prank(address(0xBAD));
        vm.expectRevert("over per-item limit");
        ff.buyFor(0, user);
    }

    function test_LateTryEmitsMissedNotRevert() public {
        vm.prank(human);
        ff.deposit{ value: 1 ether }();
        vm.prank(human);
        ff.buy(0);
        vm.expectEmit(true, false, false, true);
        emit Missed(0, agent);
        vm.prank(agent);
        ff.buyFor(0, user);
    }

    function test_Withdraw() public {
        vm.startPrank(user);
        ff.deposit{ value: 1 ether }();
        uint256 before = user.balance;
        ff.withdraw(0.4 ether);
        vm.stopPrank();
        assertEq(user.balance, before + 0.4 ether);
        assertEq(ff.balance(user), 0.6 ether);
    }
}
