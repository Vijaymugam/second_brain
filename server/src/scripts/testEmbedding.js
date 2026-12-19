require("dotenv").config();

const {
  generateEmbedding,
} = require("../services/embedding.service");

const testEmbedding = async () => {
  try {
    console.log("Testing Ollama embedding service...");

    const embedding = await generateEmbedding(
      "Second Brain stores knowledge from uploaded documents."
    );

    console.log("--------------------------------");
    console.log("EMBEDDING SUCCESSFUL");
    console.log("--------------------------------");
    console.log("Dimensions:", embedding.length);
    console.log("First 5 values:", embedding.slice(0, 5));
  } catch (error) {
    console.error("EMBEDDING TEST FAILED:", error.message);
    process.exitCode = 1;
  }
};

testEmbedding();