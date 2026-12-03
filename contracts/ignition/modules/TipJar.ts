import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("TipJarModule", (m) => ({ tipJar: m.contract("TipJar") }));
