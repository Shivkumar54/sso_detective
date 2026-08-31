import forge from 'node-forge';
import { canonicalize } from './canonicalize.js';

function base64ToBytes(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function bytesToBase64(bytes) {
  let bin = '';
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b);
  return btoa(bin);
}

// Extracts the SPKI (SubjectPublicKeyInfo) DER bytes from an X.509 PEM
// certificate, so we can hand it to Web Crypto's importKey. forge does the
// ASN.1 parsing here - Web Crypto itself has no certificate parser.
function spkiDerFromCertPem(certPem) {
  const cert = forge.pki.certificateFromPem(certPem);
  const spkiAsn1 = forge.pki.publicKeyToAsn1(cert.publicKey);
  const der = forge.asn1.toDer(spkiAsn1).getBytes();
  const bytes = new Uint8Array(der.length);
  for (let i = 0; i < der.length; i++) bytes[i] = der.charCodeAt(i);
  return bytes;
}

async function importVerifyKey(certPem) {
  const spkiDer = spkiDerFromCertPem(certPem);
  return crypto.subtle.importKey(
    'spki',
    spkiDer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );
}

function findById(doc, id) {
  const all = doc.getElementsByTagName('*');
  for (const el of all) {
    if (el.getAttribute && el.getAttribute('ID') === id) return el;
  }
  return null;
}

/**
 * Verifies a <ds:Signature> found in a SAML document against a trusted IdP
 * certificate. Returns { valid, reason } - never throws for normal
 * validation failures, only for structurally missing pieces.
 */
export async function verifySignature(doc, idpCertificatePem) {
  const signatureNode = doc.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'Signature')[0];
  if (!signatureNode) {
    return { valid: false, reason: 'No <Signature> element found in the response - it is unsigned and cannot be trusted.' };
  }

  const signedInfoNode = signatureNode.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'SignedInfo')[0];
  const referenceNode = signedInfoNode?.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'Reference')[0];
  const digestValueNode = signedInfoNode?.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'DigestValue')[0];
  const signatureValueNode = signatureNode.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'SignatureValue')[0];

  if (!signedInfoNode || !referenceNode || !digestValueNode || !signatureValueNode) {
    return { valid: false, reason: 'Signature element is present but malformed - missing SignedInfo, Reference, DigestValue, or SignatureValue.' };
  }

  const referenceUri = (referenceNode.getAttribute('URI') || '').replace(/^#/, '');
  const referencedNode = referenceUri ? findById(doc, referenceUri) : null;

  if (!referencedNode) {
    return { valid: false, reason: `Signature references element ID "${referenceUri}" but no element with that ID exists in the document.` };
  }

  if (!idpCertificatePem || !idpCertificatePem.includes('BEGIN CERTIFICATE')) {
    return { valid: false, reason: 'No valid IdP certificate (PEM, X.509) was provided to verify against.' };
  }

  // 1. Does the digest of the referenced element match what's claimed?
  // This is the check that catches content tampering.
  const canonicalReferenced = canonicalize(referencedNode);
  const digestBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonicalReferenced));
  const computedDigest = bytesToBase64(digestBuffer);
  const claimedDigest = digestValueNode.textContent.trim();

  if (computedDigest !== claimedDigest) {
    return {
      valid: false,
      reason: 'Digest mismatch: the referenced content does not match the digest recorded in the signature. This means the response was altered after signing.',
    };
  }

  // 2. Was SignedInfo really signed by the trusted IdP's private key?
  let key;
  try {
    key = await importVerifyKey(idpCertificatePem);
  } catch (err) {
    return { valid: false, reason: `Could not parse the provided IdP certificate: ${err.message}` };
  }

  const canonicalSignedInfo = canonicalize(signedInfoNode);
  const signatureBytes = base64ToBytes(signatureValueNode.textContent.trim());

  let signatureValid;
  try {
    signatureValid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      signatureBytes,
      new TextEncoder().encode(canonicalSignedInfo)
    );
  } catch (err) {
    return { valid: false, reason: `Signature verification error: ${err.message}` };
  }

  if (!signatureValid) {
    return {
      valid: false,
      reason: 'Signature does not verify against the configured IdP certificate - it may be signed by a different key entirely.',
    };
  }

  return { valid: true };
}
