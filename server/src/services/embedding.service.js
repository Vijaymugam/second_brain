
const OLLAMA_BASE_URL =
  process.env.OLLAMA_BASE_URL || "http://localhost:11434";

const EMBEDDING_MODEL =
  process.env.OLLAMA_EMBEDDING_MODEL || "nomic-embed-text:latest";

const generateEmbedding = async (text) => {
  if (!text || typeof text !== "string" || !text.trim()) {
    throw new Error("Valid text is required to generate an embedding.");
  }

  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/embed`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: EMBEDDING_MODEL,
        input: text,
      }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`Ollama error: ${errorData}`);
    }

    const data = await response.json();
    const embedding = data.embeddings?.[0];

    if (!Array.isArray(embedding) || embedding.length !== 768) {
      throw new Error("Invalid embedding returned by Ollama.");
    }

    return embedding;
  } catch (error) {
    console.error("Embedding generation failed:", error.message);
    throw error;
  }
};

const generateEmbeddings = async (texts) => {
  if (!Array.isArray(texts) || texts.length === 0) {
    return [];
  }

  // Process sequentially to avoid overwhelming local resources.
  const embeddings = [];

  for (const text of texts) {
    const embedding = await generateEmbedding(text);
    embeddings.push(embedding);
  }

  return embeddings;
};

module.exports = {
  generateEmbedding,
  generateEmbeddings,
};
