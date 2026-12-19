
const prisma = require("../config/prisma");

const {
  generateEmbedding,
} = require("./embedding.service");

/**
 * Calculate cosine similarity between two vectors.
 */
const cosineSimilarity = (vectorA, vectorB) => {
  if (
    !Array.isArray(vectorA) ||
    !Array.isArray(vectorB) ||
    vectorA.length === 0 ||
    vectorA.length !== vectorB.length
  ) {
    return 0;
  }

  let dotProduct = 0;
  let magnitudeA = 0;
  let magnitudeB = 0;

  for (let i = 0; i < vectorA.length; i++) {
    const a = Number(vectorA[i]);
    const b = Number(vectorB[i]);

    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      return 0;
    }

    dotProduct += a * b;
    magnitudeA += a * a;
    magnitudeB += b * b;
  }

  if (magnitudeA === 0 || magnitudeB === 0) {
    return 0;
  }

  return dotProduct / (
    Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB)
  );
};

/**
 * Search document chunks using semantic similarity.
 */
const searchSimilarChunks = async ({
  userId,
  query,
  topK = 5,
  minSimilarity = 0,
}) => {
  if (!userId) {
    throw new Error("User ID is required.");
  }

  if (!query || typeof query !== "string" || !query.trim()) {
    throw new Error("A valid search query is required.");
  }

  const safeTopK = Math.min(
    20,
    Math.max(1, Number.parseInt(topK, 10) || 5)
  );

  // Generate embedding for the user's question.
  const queryEmbedding = await generateEmbedding(query.trim());

  // Retrieve embeddings belonging only to this user's ready documents.
  const storedChunks = await prisma.documentChunk.findMany({
    where: {
      document: {
        is: {
          userId,
          status: "READY",
        },
      },
    },
    select: {
      id: true,
      documentId: true,
      chunkIndex: true,
      content: true,
      embedding: true,
      document: {
        select: {
          id: true,
          name: true,
          originalName: true,
        },
      },
    },
  });

  // Calculate similarity and discard invalid or irrelevant vectors.
  const results = storedChunks
    .filter((chunk) => Array.isArray(chunk.embedding))
    .map((chunk) => ({
      chunkId: chunk.id,
      documentId: chunk.documentId,
      chunkIndex: chunk.chunkIndex,
      content: chunk.content,
      documentName: chunk.document.name,
      originalName: chunk.document.originalName,
      similarity: cosineSimilarity(
        queryEmbedding,
        chunk.embedding
      ),
    }))
    .filter(
      (chunk) =>
        Number.isFinite(chunk.similarity) &&
        chunk.similarity >= minSimilarity
    )
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, safeTopK);

  return results;
};

module.exports = {
  cosineSimilarity,
  searchSimilarChunks,
};
