// TypeScript tests: every function, every event and every custom error of TipJar.
import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();

describe("TipJar", function () {
  async function deployFixture() {
    const [creator, fan, other] = await ethers.getSigners();
    const jar = await ethers.deployContract("TipJar");
    await jar.connect(creator).register("Ali");
    return { jar, creator, fan, other };
  }

  it("registers a creator and emits CreatorRegistered", async function () {
    const { jar, fan } = await networkHelpers.loadFixture(deployFixture);
    await expect(jar.connect(fan).register("Sara")).to.emit(jar, "CreatorRegistered").withArgs(fan.address, "Sara");
    const c = await jar.creators(fan.address);
    expect(c.name).to.equal("Sara");
    expect(c.registered).to.equal(true);
    expect(c.balance).to.equal(0n);
  });

  it("lets a creator rename and emits CreatorRenamed", async function () {
    const { jar, creator } = await networkHelpers.loadFixture(deployFixture);
    await expect(jar.connect(creator).rename("Ali Khan")).to.emit(jar, "CreatorRenamed").withArgs(creator.address, "Ali Khan");
    expect((await jar.creators(creator.address)).name).to.equal("Ali Khan");
  });

  it("accepts a tip, adds it to the balance and emits Tipped", async function () {
    const { jar, creator, fan } = await networkHelpers.loadFixture(deployFixture);
    await expect(jar.connect(fan).tip(creator.address, "gm", { value: 10n }))
      .to.emit(jar, "Tipped")
      .withArgs(creator.address, fan.address, 10n, "gm");
    await jar.connect(fan).tip(creator.address, "again", { value: 5n });
    expect((await jar.creators(creator.address)).balance).to.equal(15n);
  });

  it("withdraws the whole balance to the creator and emits Withdrawn", async function () {
    const { jar, creator, fan } = await networkHelpers.loadFixture(deployFixture);
    await jar.connect(fan).tip(creator.address, "gm", { value: 10n });
    await expect(jar.connect(creator).withdraw()).to.changeEtherBalance(ethers, creator, 10n);
    expect((await jar.creators(creator.address)).balance).to.equal(0n);
  });

  it("emits Withdrawn with the amount", async function () {
    const { jar, creator, fan } = await networkHelpers.loadFixture(deployFixture);
    await jar.connect(fan).tip(creator.address, "gm", { value: 7n });
    await expect(jar.connect(creator).withdraw()).to.emit(jar, "Withdrawn").withArgs(creator.address, 7n);
  });

  it("reverts AlreadyRegistered when registering twice", async function () {
    const { jar, creator } = await networkHelpers.loadFixture(deployFixture);
    await expect(jar.connect(creator).register("Again")).to.be.revertedWithCustomError(jar, "AlreadyRegistered");
  });

  it("reverts InvalidName for an empty or too long name", async function () {
    const { jar, fan, creator } = await networkHelpers.loadFixture(deployFixture);
    await expect(jar.connect(fan).register("")).to.be.revertedWithCustomError(jar, "InvalidName");
    await expect(jar.connect(creator).rename("x".repeat(33))).to.be.revertedWithCustomError(jar, "InvalidName");
  });

  it("reverts NotRegistered when tipping an unknown address or renaming without registering", async function () {
    const { jar, fan, other } = await networkHelpers.loadFixture(deployFixture);
    await expect(jar.connect(fan).tip(other.address, "hi", { value: 1n })).to.be.revertedWithCustomError(jar, "NotRegistered");
    await expect(jar.connect(fan).rename("Nope")).to.be.revertedWithCustomError(jar, "NotRegistered");
  });

  it("reverts ZeroTip for a tip of 0", async function () {
    const { jar, creator, fan } = await networkHelpers.loadFixture(deployFixture);
    await expect(jar.connect(fan).tip(creator.address, "x")).to.be.revertedWithCustomError(jar, "ZeroTip");
  });

  it("reverts CannotTipYourself when a creator tips themselves", async function () {
    const { jar, creator } = await networkHelpers.loadFixture(deployFixture);
    await expect(jar.connect(creator).tip(creator.address, "me", { value: 1n })).to.be.revertedWithCustomError(
      jar,
      "CannotTipYourself",
    );
  });

  it("reverts MessageTooLong for a message over 140 bytes", async function () {
    const { jar, creator, fan } = await networkHelpers.loadFixture(deployFixture);
    await expect(jar.connect(fan).tip(creator.address, "x".repeat(141), { value: 1n })).to.be.revertedWithCustomError(
      jar,
      "MessageTooLong",
    );
  });

  it("reverts NothingToWithdraw with a zero balance, and NotRegistered for non-creators", async function () {
    const { jar, creator, fan } = await networkHelpers.loadFixture(deployFixture);
    await expect(jar.connect(creator).withdraw()).to.be.revertedWithCustomError(jar, "NothingToWithdraw");
    await expect(jar.connect(fan).withdraw()).to.be.revertedWithCustomError(jar, "NotRegistered");
  });
});
