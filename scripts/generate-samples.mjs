// Run with: node scripts/generate-samples.mjs
//
// This is a dev-time tool, not part of the deployed app. It exists so the
// demo samples have REAL signatures (real RSA keypair, real digest, real
// signature bytes) rather than fake placeholder text - meaning the app's
// signature check is genuinely exercised, not simulated, when someone loads
// a sample from the UI.

import forge from 'node-forge';
import { DOMParser } from '@xmldom/xmldom';
import { canonicalize } from '../src/lib/canonicalize.js';

function iso(offsetMs) {
  return new Date(Date.now() + offsetMs).toISOString();
}

// deterministic-ish demo values
const ENTITY_ID = 'https://acmeapp.example.com/sp';
const ACS_URL = 'https://acmeapp.example.com/sso/acs';

function generateKeyAndCert() {
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = '01';
  cert.validity.notBefore = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
  cert.validity.notAfter = new Date(Date.now() + 10 * 365 * 24 * 60 * 60 * 1000);
  const attrs = [{ name: 'commonName', value: 'login.okta.com' }, { name: 'organizationName', value: 'Okta Demo IdP' }];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.sign(keys.privateKey, forge.md.sha256.create());
  return { privateKey: keys.privateKey, certPem: forge.pki.certificateToPem(cert) };
}

function buildUnsignedXml({ id, audience, recipient, notBefore, notOnOrAfter }) {
  const NS = `xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" xmlns:ds="http://www.w3.org/2000/09/xmldsig#"`;
  return `<samlp:Response ${NS} ID="r1" Version="2.0" IssueInstant="${iso(-1000)}"><saml:Issuer>https://login.okta.com/acme</saml:Issuer><samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/></samlp:Status><saml:Assertion ID="${id}" Version="2.0" IssueInstant="${iso(-1000)}"><saml:Issuer>https://login.okta.com/acme</saml:Issuer><saml:Subject><saml:NameID Format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress">shiv@acme.com</saml:NameID><saml:SubjectConfirmation Method="urn:oasis:names:tc:SAML:2.0:cm:bearer"><saml:SubjectConfirmationData Recipient="${recipient}" NotOnOrAfter="${notOnOrAfter}"/></saml:SubjectConfirmation></saml:Subject><saml:Conditions NotBefore="${notBefore}" NotOnOrAfter="${notOnOrAfter}"><saml:AudienceRestriction><saml:Audience>${audience}</saml:Audience></saml:AudienceRestriction></saml:Conditions><saml:AuthnStatement AuthnInstant="${iso(-1000)}"><saml:AuthnContext><saml:AuthnContextClassRef>urn:oasis:names:tc:SAML:2.0:ac:classes:PasswordProtectedTransport</saml:AuthnContextClassRef></saml:AuthnContext></saml:AuthnStatement><saml:AttributeStatement><saml:Attribute FriendlyName="email" Name="http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress"><saml:AttributeValue>shiv@acme.com</saml:AttributeValue></saml:Attribute><saml:Attribute FriendlyName="firstName" Name="http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname"><saml:AttributeValue>Shiv</saml:AttributeValue></saml:Attribute></saml:AttributeStatement></saml:Assertion></samlp:Response>`;
}

function signAssertion(xmlString, assertionId, privateKey, certPem) {
  const doc = new DOMParser().parseFromString(xmlString, 'text/xml');
  const assertionNode = [...doc.getElementsByTagName('saml:Assertion')].find((n) => n.getAttribute('ID') === assertionId);

  const canonicalAssertion = canonicalize(assertionNode);
  const digest = forge.md.sha256.create();
  digest.update(canonicalAssertion, 'utf8');
  const digestValue = forge.util.encode64(digest.digest().getBytes());

  const signedInfoXml = `<ds:SignedInfo xmlns:ds="http://www.w3.org/2000/09/xmldsig#" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion"><ds:CanonicalizationMethod Algorithm="custom-canon-v1"/><ds:SignatureMethod Algorithm="rsa-sha256"/><ds:Reference URI="#${assertionId}"><ds:DigestMethod Algorithm="sha256"/><ds:DigestValue>${digestValue}</ds:DigestValue></ds:Reference></ds:SignedInfo>`;
  const signedInfoDoc = new DOMParser().parseFromString(signedInfoXml, 'text/xml');
  const canonicalSignedInfo = canonicalize(signedInfoDoc.documentElement);

  const md = forge.md.sha256.create();
  md.update(canonicalSignedInfo, 'utf8');
  const signatureBytes = privateKey.sign(md);
  const signatureValue = forge.util.encode64(signatureBytes);

  const certDer = forge.pki.pemToDer(certPem).getBytes();
  const certBase64 = forge.util.encode64(certDer);

  const signatureXml = `<ds:Signature xmlns:ds="http://www.w3.org/2000/09/xmldsig#">${signedInfoXml}<ds:SignatureValue>${signatureValue}</ds:SignatureValue><ds:KeyInfo><ds:X509Data><ds:X509Certificate>${certBase64}</ds:X509Certificate></ds:X509Data></ds:KeyInfo></ds:Signature>`;

  // insert signature right after the assertion's Issuer element (common real-world placement)
  return xmlString.replace('</saml:Issuer></saml:Assertion>'.length > 0 ? /(<saml:Assertion[^>]*>\s*<saml:Issuer>[^<]*<\/saml:Issuer>)/ : '', `$1${signatureXml}`);
}

function main() {
  const { privateKey, certPem } = generateKeyAndCert();

  const validXml = buildUnsignedXml({
    id: 'a1',
    audience: ENTITY_ID,
    recipient: ACS_URL,
    notBefore: iso(-24 * 60 * 60_000),
    notOnOrAfter: iso(10 * 365 * 24 * 60 * 60_000), // long-lived so the demo doesn't silently expire
  });
  const validSigned = signAssertion(validXml, 'a1', privateKey, certPem);

  const expiredXml = buildUnsignedXml({
    id: 'a1',
    audience: ENTITY_ID,
    recipient: ACS_URL,
    notBefore: iso(-20 * 60_000),
    notOnOrAfter: iso(-10 * 60_000),
  });
  const expiredSigned = signAssertion(expiredXml, 'a1', privateKey, certPem);

  const wrongAudienceXml = buildUnsignedXml({
    id: 'a1',
    audience: 'https://someotherapp.example.com/sp',
    recipient: ACS_URL,
    notBefore: iso(-24 * 60 * 60_000),
    notOnOrAfter: iso(10 * 365 * 24 * 60 * 60_000),
  });
  const wrongAudienceSigned = signAssertion(wrongAudienceXml, 'a1', privateKey, certPem);

  const wrongRecipientXml = buildUnsignedXml({
    id: 'a1',
    audience: ENTITY_ID,
    recipient: 'https://acmeapp.example.com/wrong/acs',
    notBefore: iso(-24 * 60 * 60_000),
    notOnOrAfter: iso(10 * 365 * 24 * 60 * 60_000),
  });
  const wrongRecipientSigned = signAssertion(wrongRecipientXml, 'a1', privateKey, certPem);

  // genuinely tampered: sign a valid one, then mutate content afterward -
  // this should fail the DIGEST check for real
  const tampered = validSigned.replace('shiv@acme.com</saml:NameID>', 'attacker@evil.com</saml:NameID>');

  // unsigned: just the raw unsigned XML, no signature block at all
  const unsigned = validXml;

  // XSW: take the validly signed response and append a second, forged,
  // unsigned assertion claiming a different identity
  const forgedAssertion = `<saml:Assertion xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="forged1" Version="2.0" IssueInstant="${iso(-1000)}"><saml:Issuer>https://login.okta.com/acme</saml:Issuer><saml:Subject><saml:NameID>attacker@evil.com</saml:NameID></saml:Subject></saml:Assertion>`;
  const xswAttempt = validSigned.replace('</samlp:Response>', `${forgedAssertion}</samlp:Response>`);

  const output = `// AUTO-GENERATED by scripts/generate-samples.mjs - do not hand-edit.
// Each sample is REAL, cryptographically signed XML (RSA-2048 + SHA-256),
// generated with a genuine self-signed demo certificate, so the app's
// signature check runs for real against these - nothing here is simulated.

export const DEMO_CONFIG = {
  entityId: ${JSON.stringify(ENTITY_ID)},
  acsUrl: ${JSON.stringify(ACS_URL)},
  idpCertificate: ${JSON.stringify(certPem)},
  skewToleranceMs: 300000,
};

export const SAMPLES = [
  { id: 'valid', label: 'Valid response', description: 'Every check should pass', xml: ${JSON.stringify(validSigned)} },
  { id: 'expired', label: 'Expired assertion', description: 'NotOnOrAfter is in the past', xml: ${JSON.stringify(expiredSigned)} },
  { id: 'wrong-audience', label: 'Wrong audience', description: 'Issued for a different SP', xml: ${JSON.stringify(wrongAudienceSigned)} },
  { id: 'wrong-recipient', label: 'Wrong recipient', description: 'ACS URL does not match', xml: ${JSON.stringify(wrongRecipientSigned)} },
  { id: 'tampered', label: 'Tampered after signing', description: 'Content changed post-signature', xml: ${JSON.stringify(tampered)} },
  { id: 'unsigned', label: 'Unsigned response', description: 'No <Signature> element at all', xml: ${JSON.stringify(unsigned)} },
  { id: 'xsw', label: 'XSW attack attempt', description: 'A duplicated, forged assertion', xml: ${JSON.stringify(xswAttempt)} },
];
`;

  process.stdout.write(output);
}

main();
