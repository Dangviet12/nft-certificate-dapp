# NFT Certificate DApp (Sepolia + Pinata)

Full stack DApp:
- Solidity ERC-721 contract (Hardhat) on Sepolia
- Backend (Node/Express) uploads certificate + metadata to Pinata IPFS
- Frontend (React) issues NFT certificates and verifies by tokenId

## 1) Prerequisites
- Node.js 18+ (recommended)
- MetaMask installed
- Some Sepolia ETH for deploy/mint (from faucet)
- Pinata account (JWT)

---

## 2) Quick Start (Local)

### A. Contract (deploy Sepolia)
```bash
cd contract
npm install
cp .env.example .env
# fill SEPOLIA_RPC + PRIVATE_KEY
npm run compile
npm run deploy:sepolia
```

Copy the deployed contract address printed in terminal.

### B. Backend (Pinata uploader)
```bash
cd ../backend
npm install
cp .env.example .env
# fill PINATA_JWT
npm run dev
```

Health check: http://localhost:5050/health

### C. Frontend (UI)
```bash
cd ../frontend
npm install
cp .env.example .env
# set:
# VITE_BACKEND_URL=http://localhost:5050
# VITE_CONTRACT_ADDRESS=<DEPLOYED_ADDRESS>
npm run dev
```

Open: http://localhost:5173

---

## 3) What to edit (important)

### (1) Pinata JWT
- file: `backend/.env`
- set: `PINATA_JWT=...`

### (2) Sepolia RPC + Private Key (deploy only)
- file: `contract/.env`
- set: `SEPOLIA_RPC=...`
- set: `PRIVATE_KEY=...` (wallet deployer/admin)

### (3) Contract address for UI
- file: `frontend/.env`
- set: `VITE_CONTRACT_ADDRESS=0x...`

### (4) IPFS Gateway (optional)
- file: `backend/.env` and `frontend/.env`
- default: Pinata gateway

---

## 4) Demo flow (for presentation)
1. Admin connects MetaMask (must be deployer wallet)
2. Admin fills student info + uploads PDF/PNG
3. Backend returns `tokenURI` (ipfs://metaCID)
4. Frontend calls contract `issueCertificate(to, tokenURI)`
5. Viewer verifies by entering tokenId: shows owner + revoked + IPFS metadata + preview

---

## 5) Notes / common issues
- If MetaMask is not on Sepolia, switch network.
- If `Upload failed`, check backend logs + verify PINATA_JWT.
- If verify cannot fetch metadata, change gateway: `VITE_IPFS_GATEWAY`.

---

## 6) Optional upgrade: block transfers (non-transferable certificate)
This template allows transfers by default (ERC-721 standard).  
If you need "Soulbound certificate", tell me and I can provide the exact contract patch.
