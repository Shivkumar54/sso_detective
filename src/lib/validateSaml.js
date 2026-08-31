import { verifySignature } from './verifySignature.js';

const NS_RESOLVER = (prefix) =>
  ({
    samlp: 'urn:oasis:names:tc:SAML:2.0:protocol',
    saml: 'urn:oasis:names:tc:SAML:2.0:assertion',
    ds: 'http://www.w3.org/2000/09/xmldsig#',
  }[prefix] || null);

function xstr(doc, expr) {
  return doc.evaluate(expr, doc, NS_RESOLVER, XPathResult.STRING_TYPE, null).stringValue || '';
}

function xnodes(doc, expr) {
  const r = doc.evaluate(expr, doc, NS_RESOLVER, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
  const out = [];
  for (let i = 0; i < r.snapshotLength; i++) out.push(r.snapshotItem(i));
  return out;
}

/**
 * Accepts either raw XML or base64-encoded XML (the format a real
 * SAMLResponse arrives in over the wire).
 */
export function decode(rawInput) {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) throw new Error('SAML input is empty');
  if (trimmed.startsWith('<')) return trimmed;

  let decoded;
  try {
    decoded = atob(trimmed.replace(/\s/g, ''));
  } catch {
    throw new Error('Input is neither valid XML nor valid base64');
  }
  if (!decoded.trim().startsWith('<')) {
    throw new Error('Decoded content does not look like XML - check the input is a real SAMLResponse');
  }
  return decoded;
}

function parseXml(xmlString) {
  const doc = new DOMParser().parseFromString(xmlString, 'application/xml');
  const parserError = doc.getElementsByTagName('parsererror')[0];
  if (parserError) throw new Error('Malformed XML - could not parse the response.');
  return doc;
}

// Namespace-URI-based extraction so it works the same regardless of which
// IdP sent it (Azure AD, Okta, etc. use different prefixes for the same
// underlying spec namespace).
const CLAIM_ALIASES = {
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress': 'email',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname': 'firstName',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/surname': 'lastName',
};

function normalize(doc) {
  const assertionCount = xnodes(doc, '//saml:Assertion').length;
  const attributeNodes = xnodes(doc, '//saml:AttributeStatement/saml:Attribute');
  const claims = {};
  for (const node of attributeNodes) {
    const rawName = node.getAttribute('FriendlyName') || node.getAttribute('Name');
    const key = CLAIM_ALIASES[rawName] || rawName;
    const values = [];
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 1 && child.localName === 'AttributeValue') values.push(child.textContent);
    }
    claims[key] = values.length === 1 ? values[0] : values;
  }

  return {
    issuer: xstr(doc, 'string(//saml:Issuer/text())'),
    nameId: xstr(doc, 'string(//saml:NameID/text())'),
    audience: xstr(doc, 'string(//saml:Audience/text())'),
    recipient: xstr(doc, 'string(//saml:SubjectConfirmationData/@Recipient)'),
    notBefore: xstr(doc, 'string(//saml:Conditions/@NotBefore)'),
    notOnOrAfter: xstr(doc, 'string(//saml:Conditions/@NotOnOrAfter)'),
    assertionCount,
    claims,
  };
}

function checkTiming(a, skewToleranceMs = 300000) {
  if (!a.notBefore || !a.notOnOrAfter) {
    return { check: 'timing', status: 'fail', reason: 'Response is missing NotBefore/NotOnOrAfter timestamps.' };
  }
  const now = Date.now();
  const nb = new Date(a.notBefore).getTime();
  const na = new Date(a.notOnOrAfter).getTime();
  if (Number.isNaN(nb) || Number.isNaN(na)) {
    return { check: 'timing', status: 'fail', reason: 'NotBefore/NotOnOrAfter timestamps could not be parsed.' };
  }
  if (now > na + skewToleranceMs) {
    return {
      check: 'timing',
      status: 'fail',
      reason: `Response expired at ${a.notOnOrAfter} (checked at ${new Date(now).toISOString()}).`,
      evidence: a.notOnOrAfter,
    };
  }
  if (now < nb - skewToleranceMs) {
    return { check: 'timing', status: 'fail', reason: `Response is not valid yet - becomes valid at ${a.notBefore}.`, evidence: a.notBefore };
  }
  return { check: 'timing', status: 'pass' };
}

function checkAudience(a, expectedEntityId) {
  if (a.audience !== expectedEntityId) {
    return {
      check: 'audience',
      status: 'fail',
      reason: `Response audience "${a.audience}" does not match your configured entity ID "${expectedEntityId}".`,
      evidence: a.audience,
    };
  }
  return { check: 'audience', status: 'pass' };
}

function checkRecipient(a, expectedAcsUrl) {
  if (a.recipient !== expectedAcsUrl) {
    return {
      check: 'recipient',
      status: 'fail',
      reason: `Response recipient "${a.recipient}" does not match your configured ACS URL "${expectedAcsUrl}".`,
      evidence: a.recipient,
    };
  }
  return { check: 'recipient', status: 'pass' };
}

function checkXSW(doc, assertionCount) {
  if (assertionCount > 1) {
    return {
      check: 'xsw',
      status: 'fail',
      reason: `Found ${assertionCount} <Assertion> elements in one response. This is a classic XML Signature Wrapping (XSW) pattern - an attacker duplicates a signed assertion and injects a forged one alongside it.`,
      evidence: `${assertionCount} assertions found`,
    };
  }
  const idAttrs = xnodes(doc, '//*[@ID]').map((n) => n.getAttribute('ID'));
  const dup = idAttrs.filter((id, i) => idAttrs.indexOf(id) !== i);
  if (dup.length > 0) {
    return {
      check: 'xsw',
      status: 'fail',
      reason: `Duplicate ID attributes found: ${[...new Set(dup)].join(', ')}. This can be used to confuse which element a signature actually covers.`,
      evidence: dup.join(', '),
    };
  }
  return { check: 'xsw', status: 'pass' };
}

const PRIORITY = ['signature', 'xsw', 'timing', 'audience', 'recipient'];

function rank(checks) {
  const failed = checks.filter((c) => c.status === 'fail');
  if (failed.length === 0) return { overallStatus: 'pass', headlineReason: 'All checks passed - this response is valid.' };
  const headline = [...failed].sort((a, b) => PRIORITY.indexOf(a.check) - PRIORITY.indexOf(b.check))[0];
  return { overallStatus: 'fail', headlineReason: headline.reason };
}

/**
 * Runs the full validation pipeline entirely client-side - no server
 * involved. Real RSA signature verification runs via the Web Crypto API.
 */
export async function validateSaml(samlInput, config) {
  const xmlString = decode(samlInput);
  const doc = parseXml(xmlString);
  const a = normalize(doc);

  const sigResult = await verifySignature(doc, config.idpCertificate);

  const checks = [
    { check: 'signature', status: sigResult.valid ? 'pass' : 'fail', reason: sigResult.reason },
    checkTiming(a, config.skewToleranceMs),
    checkAudience(a, config.entityId),
    checkRecipient(a, config.acsUrl),
    checkXSW(doc, a.assertionCount),
  ];

  const { overallStatus, headlineReason } = rank(checks);

  return {
    overallStatus,
    headlineReason,
    checks,
    decodedXml: xmlString,
    claims: a.claims,
    nameId: a.nameId,
    issuer: a.issuer,
  };
}
