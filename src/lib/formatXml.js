export function prettyPrintXml(xml) {
  const collapsed = xml.replace(/>\s*</g, '><').trim();
  let formatted = '';
  let indent = 0;
  const tokens = collapsed.split(/(<[^>]+>)/g).filter(Boolean);

  for (const token of tokens) {
    if (!token.startsWith('<')) {
      formatted += token.trim();
      continue;
    }
    const isClosing = /^<\//.test(token);
    const isSelfClosing = /\/>$/.test(token);
    const isDeclaration = /^<\?/.test(token);

    if (isClosing) indent = Math.max(indent - 1, 0);
    formatted += '\n' + '  '.repeat(indent) + token;
    if (!isClosing && !isSelfClosing && !isDeclaration) indent += 1;
  }

  return formatted.trim();
}
