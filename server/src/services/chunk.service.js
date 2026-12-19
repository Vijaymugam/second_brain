
const chunkText = (text, chunkSize = 1000, overlap = 200) => {
  if (!text || typeof text !== "string") {
    throw new Error("Valid document text is required.");
  }

  if (chunkSize <= 0 || overlap < 0 || overlap >= chunkSize) {
    throw new Error("Invalid chunk size or overlap.");
  }

  const normalizedText = text
    .replace(/\r\n/g, "\n")
    .replace(/\s+/g, " ")
    .trim();

  const chunks = [];
  let start = 0;

  while (start < normalizedText.length) {
    let end = Math.min(start + chunkSize, normalizedText.length);

    // Try to end at a word boundary.
    if (end < normalizedText.length) {
      const lastSpace = normalizedText.lastIndexOf(" ", end);

      if (lastSpace > start) {
        end = lastSpace;
      }
    }

    const content = normalizedText.slice(start, end).trim();

    if (content) {
      chunks.push({
        chunkIndex: chunks.length,
        content,
        tokenCount: Math.ceil(content.length / 4),
      });
    }

    if (end >= normalizedText.length) {
      break;
    }

    start = end - overlap;
  }

  return chunks;
};

module.exports = { chunkText };
