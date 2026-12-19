
const {
  searchSimilarChunks,
} = require("./vectorSearch.service");

const {
  generateAnswer,
} = require("./llm.service");

const generateRAGResponse = async ({
  userId,
  question,
  conversationHistory = [],
  topK = 5,
}) => {
  if (!userId) {
    throw new Error("User ID is required.");
  }

  if (!question || typeof question !== "string" || !question.trim()) {
    throw new Error("A valid question is required.");
  }

  // Step 1: Find relevant document chunks.
  const relevantChunks = await searchSimilarChunks({
    userId,
    query: question.trim(),
    topK,
    minSimilarity: 0,
  });

  // Step 2: Handle cases where no document content exists.
  if (relevantChunks.length === 0) {
    return {
      answer:
        "I couldn't find relevant information in your uploaded documents. Try uploading more documents or asking a different question.",
      model: null,
      promptTokens: 0,
      completionTokens: 0,
      sources: [],
    };
  }

  // Step 3: Build context from retrieved chunks.
  const context = relevantChunks
    .map((chunk, index) => {
      return `
[SOURCE ${index + 1}]
Document: ${chunk.originalName}
Chunk: ${chunk.chunkIndex}

Content:
${chunk.content}
`;
    })
    .join("\n-----------------------------\n");

  // Step 4: Keep recent conversation history.
  const safeHistory = conversationHistory
    .filter(
      (message) =>
        ["user", "assistant"].includes(message.role) &&
        typeof message.content === "string"
    )
    .slice(-6);

  // Step 5: Generate an answer using Ollama.
  const llmResponse = await generateAnswer({
    question: question.trim(),
    context,
    conversationHistory: safeHistory,
  });

  // Step 6: Prepare source references.
  const sources = relevantChunks.map((chunk, index) => ({
    position: index + 1,
    documentId: chunk.documentId,
    chunkId: chunk.chunkId,
    documentName: chunk.originalName,
    chunkIndex: chunk.chunkIndex,
    relevanceScore: chunk.similarity,
    excerpt: chunk.content.slice(0, 500),
  }));

  return {
    answer: llmResponse.answer,
    model: llmResponse.model,
    promptTokens: llmResponse.promptTokens,
    completionTokens: llmResponse.completionTokens,
    sources,
  };
};

module.exports = {
  generateRAGResponse,
};
