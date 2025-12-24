# Contract (Hardhat)

## Setup
```bash
npm install
cp .env.example .env
# fill SEPOLIA_RPC + PRIVATE_KEY
```

## Compile
```bash
npm run compile
```

## Deploy to Sepolia
```bash
npm run deploy:sepolia
```

After deploy, copy the printed contract address to:
- `frontend/.env` (VITE_CONTRACT_ADDRESS)
