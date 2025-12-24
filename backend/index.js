import express from "express";
import cors from "cors";
import multer from "multer";
import dotenv from "dotenv";
import axios from "axios";
import FormData from "form-data";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ storage: multer.memoryStorage() });

const PINATA_PIN_FILE = "https://api.pinata.cloud/pinning/pinFileToIPFS";
const PINATA_PIN_JSON = "https://api.pinata.cloud/pinning/pinJSONToIPFS";

function requireEnv(name) {
  if (!process.env[name]) throw new Error(`Missing env: ${name}`);
}

requireEnv("PINATA_JWT");
requireEnv("PUBLIC_GATEWAY");

async function pinFileToIPFS(fileBuffer, fileName, mimeType) {
  const form = new FormData();
  form.append("file", fileBuffer, { filename: fileName, contentType: mimeType });

  const res = await axios.post(PINATA_PIN_FILE, form, {
    headers: {
      Authorization: `Bearer ${process.env.PINATA_JWT}`,
      ...form.getHeaders(),
    },
    maxBodyLength: Infinity,
  });

  return res.data.IpfsHash; // CID
}

async function pinJSONToIPFS(json) {
  const res = await axios.post(PINATA_PIN_JSON, json, {
    headers: { Authorization: `Bearer ${process.env.PINATA_JWT}` },
  });
  return res.data.IpfsHash; // CID
}

/**
 * POST /api/upload-certificate
 * multipart/form-data:
 * - file (pdf/png/jpg)
 * - studentName, studentId, courseName, issuedDate, issuerName
 *
 * Response:
 * - tokenURI: ipfs://<metaCID>
 * - tokenURIHttp: <PUBLIC_GATEWAY>/<metaCID>
 */
app.post("/api/upload-certificate", upload.single("file"), async (req, res) => {
  try {
    const { studentName, studentId, courseName, issuedDate, issuerName } = req.body;

    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    // 1) pin file
    const fileCID = await pinFileToIPFS(req.file.buffer, req.file.originalname, req.file.mimetype);
    const fileIpfs = `ipfs://${fileCID}`;
    const fileHttp = `${process.env.PUBLIC_GATEWAY}${fileCID}`;

    // 2) create metadata for ERC721 tokenURI
    const metadata = {
      name: `Certificate - ${studentName || "Student"}`,
      description: "NFT Certificate issued on Sepolia and stored on IPFS (Pinata).",
      // For PDF, most marketplaces use animation_url. We provide both.
      image: fileHttp,
      animation_url: fileHttp,
      external_url: fileHttp,
      attributes: [
        { trait_type: "Student Name", value: studentName || "" },
        { trait_type: "Student ID", value: studentId || "" },
        { trait_type: "Course", value: courseName || "" },
        { trait_type: "Issued Date", value: issuedDate || "" },
        { trait_type: "Issuer", value: issuerName || "" },
        { trait_type: "File CID", value: fileCID },
      ],
      properties: {
        file: {
          uri: fileIpfs,
          gateway: fileHttp,
          mimeType: req.file.mimetype,
          fileName: req.file.originalname,
        },
      },
    };

    // 3) pin metadata JSON
    const metaCID = await pinJSONToIPFS(metadata);
    const tokenURI = `ipfs://${metaCID}`;
    const tokenURIHttp = `${process.env.PUBLIC_GATEWAY}${metaCID}`;

    res.json({ fileCID, metaCID, tokenURI, tokenURIHttp, fileHttp });
  } catch (err) {
    console.error(err?.response?.data || err.message);
    res.status(500).json({ error: "Upload failed", details: err?.response?.data || err.message });
  }
});

app.get("/health", (req, res) => res.json({ ok: true }));

app.listen(process.env.PORT || 5050, () => {
  console.log(`Backend running on port ${process.env.PORT || 5050}`);
});
