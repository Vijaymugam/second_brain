
const {
  searchSimilarChunks,
} = require("../services/vectorSearch.service");

const semanticSearch = async (req, res) => {
  try {
    const { query, topK = 5 } = req.body || {};

    if (!query || typeof query !== "string" || !query.trim()) {
      return res.status(400).json({
        success: false,
        message: "A search query is required.",
      });
    }

    if (query.trim().length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Search query cannot exceed 2,000 characters.",
      });
    }

    const requestedTopK = Number(topK);

    if (
      !Number.isInteger(requestedTopK) ||
      requestedTopK < 1 ||
      requestedTopK > 20
    ) {
      return res.status(400).json({
        success: false,
        message: "topK must be an integer between 1 and 20.",
      });
    }

    const results = await searchSimilarChunks({
      userId: req.user.userId,
      query: query.trim(),
      topK: requestedTopK,
      minSimilarity: 0,
    });

    return res.status(200).json({
      success: true,
      message: "Semantic search completed successfully.",
      data: {
        query: query.trim(),
        totalResults: results.length,
        results: results.map((result) => ({
          chunkId: result.chunkId,
          documentId: result.documentId,
          documentName: result.originalName,
          chunkIndex: result.chunkIndex,
          content: result.content,
          similarity: result.similarity,
        })),
      },
    });
  } catch (error) {
    console.error("Semantic search error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to perform semantic search.",
    });
  }
};

module.exports = {
  semanticSearch,
};
