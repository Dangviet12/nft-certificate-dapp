const hre = require("hardhat");

async function main() {
  const CertificateNFT = await hre.ethers.getContractFactory("CertificateNFT");
  const nft = await CertificateNFT.deploy("University Certificate", "UCERT");
  await nft.waitForDeployment();

  const address = await nft.getAddress();
  console.log("CertificateNFT deployed to:", address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
