
const { chunkText } = require("../services/chunk.service");

const sampleText = `
SecondBrain is a local AI knowledge management application.
It allows users to upload documents and ask questions about them.
Ollama provides local language models and embeddings.
The application uses MySQL to store document metadata.
`;

const chunks = chunkText(sampleText, 100, 20);

console.log("Total chunks:", chunks.length);
console.log(JSON.stringify(chunks, null, 2));
