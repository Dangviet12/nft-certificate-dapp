# Backend (Pinata uploader)

## Setup
```bash
npm install
cp .env.example .env
# fill PINATA_JWT
```

## Run
```bash
npm run dev
```

- Health check: `GET http://localhost:5050/health`
- Upload endpoint: `POST http://localhost:5050/api/upload-certificate`
