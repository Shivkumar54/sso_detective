// A pragmatic canonicalizer, not a full W3C XML-C14N implementation.
//
// What it does: renders an element deterministically - attributes sorted
// alphabetically, only the namespace declarations actually used by prefixes
// appearing somewhere in the subtree are made explicit on the root (whether
// they were declared locally or inherited from an ancestor), the
// <Signature> child (if present) is stripped out, and insignificant
// inter-tag whitespace is removed. This "only emit used namespaces" rule
// is what makes the result identical whether the element is canonicalized
// on its own (e.g. while signing) or in place inside a larger document
// (e.g. while verifying) - which is the actual bug class exclusive C14N
// exists to solve.
//
// What it deliberately does NOT do: handle every W3C Exclusive C14N edge
// case (comment nodes, xml:base/xml:lang inheritance, default/unprefixed
// namespaces). Real IdPs (Okta, Azure AD) sign using the full spec, so a
// response canonicalized here may not byte-match theirs even when it's
// genuinely valid. That's a known, explicit limitation - see decisions.md.

function prefixOf(qualifiedName) {
  const i = qualifiedName.indexOf(':');
  return i > 0 ? qualifiedName.slice(0, i) : null;
}

function collectUsedPrefixes(node, used = new Set()) {
  if (node.nodeType !== 1) return used;
  if (node.localName === 'Signature') return used; // never sign the signature itself

  const tagPrefix = prefixOf(node.tagName);
  if (tagPrefix) used.add(tagPrefix);

  for (const attr of Array.from(node.attributes || [])) {
    if (attr.name === 'xmlns' || attr.name.startsWith('xmlns:')) continue;
    const attrPrefix = prefixOf(attr.name);
    if (attrPrefix) used.add(attrPrefix);
  }

  for (const child of Array.from(node.childNodes || [])) {
    collectUsedPrefixes(child, used);
  }

  return used;
}

// Walks up from `node`, collecting every "xmlns" / "xmlns:prefix"
// declaration in scope. Closer declarations win (a node's own declaration
// takes priority over an ancestor's for the same prefix).
function collectInScopeNamespaces(node) {
  const namespaces = new Map();
  let current = node;
  while (current && current.nodeType === 1) {
    for (const attr of Array.from(current.attributes || [])) {
      if (attr.name === 'xmlns' || attr.name.startsWith('xmlns:')) {
        if (!namespaces.has(attr.name)) namespaces.set(attr.name, attr.value);
      }
    }
    current = current.parentNode;
  }
  return namespaces;
}

function serializeElement(node, isRoot, inheritedNs, usedPrefixes) {
  if (node.nodeType === 3 || node.nodeType === 4) {
    return (node.nodeValue || '').trim();
  }
  if (node.nodeType !== 1) return '';
  if (node.localName === 'Signature') return '';

  const ownRegularAttrs = [];
  for (const attr of Array.from(node.attributes || [])) {
    const isNsDecl = attr.name === 'xmlns' || attr.name.startsWith('xmlns:');
    if (isRoot && isNsDecl) continue; // root's namespace decls are handled separately below, filtered by usage
    ownRegularAttrs.push([attr.name, attr.value]);
  }

  let attrs = ownRegularAttrs;

  if (isRoot) {
    const nsAttrs = [];
    for (const [name, value] of inheritedNs.entries()) {
      const prefix = name === 'xmlns' ? '' : name.slice('xmlns:'.length);
      if (prefix && usedPrefixes.has(prefix)) nsAttrs.push([name, value]);
    }
    attrs = [...ownRegularAttrs, ...nsAttrs];
  }

  attrs.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

  const attrStr = attrs.map(([name, value]) => `${name}="${value}"`).join(' ');
  const openTag = attrStr ? `<${node.tagName} ${attrStr}>` : `<${node.tagName}>`;
  const closeTag = `</${node.tagName}>`;

  let inner = '';
  for (const child of Array.from(node.childNodes || [])) {
    inner += serializeElement(child, false, inheritedNs, usedPrefixes);
  }

  return openTag + inner + closeTag;
}

export function canonicalize(node) {
  const usedPrefixes = collectUsedPrefixes(node);
  const inheritedNs = collectInScopeNamespaces(node);
  return serializeElement(node, true, inheritedNs, usedPrefixes);
}
