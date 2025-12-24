import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { ethers } from "ethers";
import abiJson from "./abi/CertificateNFT.json";
import { Toast } from "./components/Toast";
import { KV } from "./components/KV";
import "./styles.css";

const BACKEND = import.meta.env.VITE_BACKEND_URL;
const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS;
const CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || "11155111");
const GATEWAY = import.meta.env.VITE_IPFS_GATEWAY || "https://gateway.pinata.cloud/ipfs/";
const ABI = abiJson.abi || abiJson;

function ipfsToHttp(uri) {
  if (!uri) return "";
  if (uri.startsWith("ipfs://")) return GATEWAY + uri.replace("ipfs://", "");
  return uri;
}

export default function App() {
  const [tab, setTab] = useState("issue"); // issue | verify
  const [account, setAccount] = useState("");
  const [status, setStatus] = useState("");

  // Issue form
  const [recipient, setRecipient] = useState("");
  const [studentName, setStudentName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [courseName, setCourseName] = useState("");
  const [issuedDate, setIssuedDate] = useState("");
  const [issuerName, setIssuerName] = useState("");
  const [file, setFile] = useState(null);
  const [mintResult, setMintResult] = useState(null);

  // Verify
  const [tokenId, setTokenId] = useState("");
  const [verifyData, setVerifyData] = useState(null);

  const hasWallet = typeof window !== "undefined" && window.ethereum;

  const provider = useMemo(() => {
    if (!hasWallet) return null;
    return new ethers.BrowserProvider(window.ethereum);
  }, [hasWallet]);

  async function connect() {
    try {
      if (!provider) return alert("Please install MetaMask");
      await window.ethereum.request({ method: "eth_requestAccounts" });
      const network = await provider.getNetwork();
      if (Number(network.chainId) !== CHAIN_ID) {
        setStatus(`Wrong network. Please switch MetaMask to Sepolia (chainId ${CHAIN_ID}).`);
      }
      const signer = await provider.getSigner();
      setAccount(await signer.getAddress());
      setStatus("Wallet connected ✅");
    } catch (e) {
      setStatus(e?.message || "Connect failed");
    }
  }

  async function getContractSigner() {
    const signer = await provider.getSigner();
    return new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);
  }

  async function issueNFT() {
    try {
      setMintResult(null);
      setStatus("");

      if (!account) return alert("Connect wallet first");
      if (!ethers.isAddress(recipient)) return alert("Recipient address invalid");
      if (!file) return alert("Please choose a certificate file (PDF/PNG/JPG)");
      if (!BACKEND) return alert("Missing VITE_BACKEND_URL in frontend .env");
      if (!CONTRACT_ADDRESS) return alert("Missing VITE_CONTRACT_ADDRESS in frontend .env");

      setStatus("1/2 Uploading file + metadata to IPFS (Pinata) via backend...");
      const form = new FormData();
      form.append("file", file);
      form.append("studentName", studentName);
      form.append("studentId", studentId);
      form.append("courseName", courseName);
      form.append("issuedDate", issuedDate);
      form.append("issuerName", issuerName);

      const up = await axios.post(`${BACKEND}/api/upload-certificate`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const { tokenURI, tokenURIHttp, fileHttp, metaCID, fileCID } = up.data;

      setStatus("2/2 Minting NFT Certificate on Sepolia...");
      const contract = await getContractSigner();
      const tx = await contract.issueCertificate(recipient, tokenURI);
      const receipt = await tx.wait();

      // Parse tokenId from event
      let mintedId = null;
      for (const log of receipt.logs) {
        try {
          const parsed = contract.interface.parseLog(log);
          if (parsed?.name === "CertificateIssued") mintedId = parsed.args.tokenId.toString();
        } catch {}
      }

      setMintResult({
        tokenId: mintedId,
        txHash: receipt.hash,
        recipient,
        tokenURI,
        tokenURIHttp,
        fileHttp,
        metaCID,
        fileCID,
      });

      setStatus("Mint success ✅");
      setTab("verify");
      setTokenId(mintedId || "");
    } catch (e) {
      console.error(e);
      setStatus(e?.reason || e?.message || "Issue failed");
    }
  }

  async function verify() {
    try {
      setVerifyData(null);
      setStatus("");

      const id = Number(tokenId);
      if (!id || id < 1) return alert("Invalid tokenId");
      if (!provider) return alert("MetaMask required (read-only still uses provider)");

      setStatus("Fetching on-chain data...");
      const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, provider);

      const [owner, uri, revoked] = await Promise.all([
        contract.ownerOf(id),
        contract.tokenURI(id),
        contract.revoked(id),
      ]);

      const metaUrl = ipfsToHttp(uri);

      setStatus("Fetching metadata from IPFS gateway...");
      const meta = await axios.get(metaUrl, { timeout: 20000 });

      const fileUrl =
        meta.data?.properties?.file?.gateway ||
        ipfsToHttp(meta.data?.properties?.file?.uri || "") ||
        meta.data?.animation_url ||
        meta.data?.image ||
        "";

      setVerifyData({
        tokenId: id,
        owner,
        revoked: Boolean(revoked),
        tokenURI: uri,
        metadataUrl: metaUrl,
        fileUrl,
        metadata: meta.data,
      });

      setStatus("Verify done ✅");
    } catch (e) {
      console.error(e);
      setStatus(e?.reason || e?.message || "Verify failed");
    }
  }

  async function revoke() {
    try {
      setStatus("");
      const id = Number(tokenId);
      if (!id || id < 1) return alert("Invalid tokenId");
      if (!account) return alert("Connect admin wallet first");

      setStatus("Revoking on-chain...");
      const contract = await getContractSigner();
      const tx = await contract.revokeCertificate(id);
      await tx.wait();

      setStatus("Revoked ✅ (verify again to see status)");
    } catch (e) {
      setStatus(e?.reason || e?.message || "Revoke failed");
    }
  }

  useEffect(() => {
    (async () => {
      if (!provider) return;
      const accs = await window.ethereum.request({ method: "eth_accounts" });
      if (accs?.[0]) setAccount(accs[0]);
    })();
  }, [provider]);

  return (
    <div className="container">
      <div className="header">
        <div className="title">
          <h1>NFT Certificate DApp</h1>
          <p>
            Sepolia + ERC-721 + Pinata IPFS. Issuer mints NFT certificates, anyone can verify by tokenId.
          </p>
        </div>

        <div className="card" style={{ minWidth: 340 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="badge">ChainId: {CHAIN_ID}</span>
            <button className="btn primary" onClick={connect}>Connect MetaMask</button>
          </div>
          <hr />
          <div className="small"><b>Contract:</b> {CONTRACT_ADDRESS || "(set VITE_CONTRACT_ADDRESS)"}</div>
          <div className="small"><b>Backend:</b> {BACKEND || "(set VITE_BACKEND_URL)"}</div>
          <div className="small"><b>Wallet:</b> {account || "(not connected)"}</div>
        </div>
      </div>

      <div className="tabs">
        <div className={"tab " + (tab === "issue" ? "active" : "")} onClick={() => setTab("issue")}>
          Issue (Admin)
        </div>
        <div className={"tab " + (tab === "verify" ? "active" : "")} onClick={() => setTab("verify")}>
          Verify (Public)
        </div>
      </div>

      <div className="grid">
        {/* Left: main */}
        <div className="card">
          {tab === "issue" ? (
            <>
              <h3 style={{ marginTop: 0 }}>Issue NFT Certificate</h3>
              <p className="small">
                Flow: upload certificate file → backend pins to Pinata (file + metadata) → mint ERC-721 with tokenURI.
              </p>

              <div className="formGrid">
                <div>
                  <label>Recipient wallet (Student)</label>
                  <input value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="0x..." />
                </div>
                <div>
                  <label>Issuer name</label>
                  <input value={issuerName} onChange={(e) => setIssuerName(e.target.value)} placeholder="University / School" />
                </div>

                <div>
                  <label>Student name</label>
                  <input value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="Nguyen Van A" />
                </div>
                <div>
                  <label>Student ID</label>
                  <input value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="SV2025xxxx" />
                </div>

                <div>
                  <label>Course name</label>
                  <input value={courseName} onChange={(e) => setCourseName(e.target.value)} placeholder="Blockchain Fundamentals" />
                </div>
                <div>
                  <label>Issued date</label>
                  <input value={issuedDate} onChange={(e) => setIssuedDate(e.target.value)} placeholder="2025-12-24" />
                </div>

                <div style={{ gridColumn: "1 / -1" }}>
                  <label>Certificate file (PDF/PNG/JPG)</label>
                  <input type="file" onChange={(e) => setFile(e.target.files?.[0])} />
                  <div className="small" style={{ marginTop: 6 }}>
                    Tip: dùng PNG/JPG để hiển thị đẹp trong preview. PDF vẫn chạy (iframe).
                  </div>
                </div>
              </div>

              <div className="row" style={{ marginTop: 12 }}>
                <button className="btn primary" onClick={issueNFT}>Upload & Mint</button>
                <span className="small">Bạn phải dùng đúng ví admin (deployer) mới mint/revoke được.</span>
              </div>

              {mintResult && (
                <div style={{ marginTop: 12 }}>
                  <hr />
                  <h4>Mint Result</h4>
                  <KV k="TokenId" v={mintResult.tokenId || "(not parsed)"} />
                  <KV k="Recipient" v={mintResult.recipient} />
                  <KV k="Tx Hash" v={mintResult.txHash} />
                  <KV k="tokenURI" v={mintResult.tokenURI} />
                  <KV k="Metadata URL" v="Open" link={mintResult.tokenURIHttp} />
                  <KV k="File URL" v="Open" link={mintResult.fileHttp} />
                </div>
              )}
            </>
          ) : (
            <>
              <h3 style={{ marginTop: 0 }}>Verify Certificate</h3>
              <p className="small">
                Nhập <b>tokenId</b> để xem owner, trạng thái revoked, và metadata từ IPFS.
              </p>

              <div className="row">
                <div style={{ flex: 1, minWidth: 220 }}>
                  <label>tokenId</label>
                  <input value={tokenId} onChange={(e) => setTokenId(e.target.value)} placeholder="1" />
                </div>
                <div style={{ paddingTop: 20 }} className="row">
                  <button className="btn primary" onClick={verify}>Verify</button>
                  <button className="btn danger" onClick={revoke}>Revoke (Admin)</button>
                </div>
              </div>

              {verifyData && (
                <DownloadSection data={verifyData} />
              )}
            </>
          )}
        </div>

        {/* Right: help */}
        <div className="card">
          <h3 style={{ marginTop: 0 }}>How it works</h3>
          <div className="small">
            <ol>
              <li><b>File</b> (PDF/PNG) được pin lên IPFS (Pinata) → CID.</li>
              <li>Tạo <b>metadata JSON</b> chuẩn NFT (tokenURI) và pin lên IPFS → metaCID.</li>
              <li>Mint ERC-721, lưu <b>tokenURI = ipfs://metaCID</b> lên blockchain.</li>
              <li>Verify: đọc on-chain (ownerOf, tokenURI, revoked) + fetch metadata từ gateway.</li>
            </ol>
            <hr />
            <b>Note:</b> Đây là chứng chỉ, thường nên <b>không chuyển nhượng</b>. Nếu thầy yêu cầu,
            bạn có thể nâng cấp contract để chặn transfer.
          </div>
        </div>
      </div>

      <Toast text={status} />
      <div className="small" style={{ marginTop: 14, opacity: .9 }}>
        © Demo for Blockchain course — ERC-721 Certificate DApp
      </div>
    </div>
  );
}

// Component declared after to keep file simple
function DownloadSection({ data }) {
  const meta = data.metadata || {};
  const fileUrl = data.fileUrl;

  const isPdf =
    (meta?.properties?.file?.mimeType || "").includes("pdf") ||
    (fileUrl || "").toLowerCase().includes(".pdf");

  return (
    <div style={{ marginTop: 12 }}>
      <hr />
      <h4>On-chain</h4>
      <KV k="Owner" v={data.owner} />
      <KV k="Revoked" v={String(data.revoked)} />
      <KV k="tokenURI" v={data.tokenURI} />
      <KV k="Metadata URL" v="Open" link={data.metadataUrl} />

      <hr />
      <h4>Metadata</h4>
      <KV k="Name" v={meta.name || ""} />
      <KV k="Description" v={meta.description || ""} />
      <KV k="File" v="Open" link={fileUrl} />

      <div className="preview">
        {isPdf ? (
          <iframe title="certificate" src={fileUrl} />
        ) : (
          <img alt="certificate" src={fileUrl} />
        )}
      </div>

      <hr />
      <details>
        <summary className="small" style={{ cursor: "pointer" }}>Raw JSON metadata</summary>
        <pre style={{ whiteSpace: "pre-wrap", marginTop: 10, fontSize: 12 }}>
          {JSON.stringify(meta, null, 2)}
        </pre>
      </details>
    </div>
  );
}
