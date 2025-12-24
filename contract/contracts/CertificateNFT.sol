// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract CertificateNFT is ERC721URIStorage, Ownable {
    uint256 public nextTokenId;
    mapping(uint256 => bool) public revoked;

    event CertificateIssued(uint256 indexed tokenId, address indexed to, string tokenURI);
    event CertificateRevoked(uint256 indexed tokenId);

    constructor(string memory name_, string memory symbol_)
        ERC721(name_, symbol_)
        Ownable(msg.sender)
    {}

    function _requireExists(uint256 tokenId) internal view {
        try this.ownerOf(tokenId) returns (address) {
            // exists
        } catch {
            revert("Token not exist");
        }
    }

    function issueCertificate(address to, string memory tokenURI_)
        external
        onlyOwner
        returns (uint256)
    {
        require(to != address(0), "Invalid recipient");

        uint256 tokenId = ++nextTokenId;
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, tokenURI_);

        emit CertificateIssued(tokenId, to, tokenURI_);
        return tokenId;
    }

    function revokeCertificate(uint256 tokenId) external onlyOwner {
        _requireExists(tokenId);
        revoked[tokenId] = true;
        emit CertificateRevoked(tokenId);
    }

    function isValid(uint256 tokenId) external view returns (bool) {
        _requireExists(tokenId);
        return !revoked[tokenId];
    }
}
