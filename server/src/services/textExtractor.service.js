
const fs = require("fs/promises");
const path = require("path");
const mammoth = require("mammoth");
const { PDFParse } = require("pdf-parse");

const extractText = async (filePath) => {
  const extension = path.extname(filePath).toLowerCase();

  try {
    let extractedText = "";

    switch (extension) {
      case ".pdf": {
        const buffer = await fs.readFile(filePath);

        const parser = new PDFParse({
          data: new Uint8Array(buffer),
        });

        try {
          const result = await parser.getText();
          extractedText = result.text;
        } finally {
          await parser.destroy();
        }

        break;
      }

      case ".docx": {
        const result = await mammoth.extractRawText({
          path: filePath,
        });

        extractedText = result.value;
        break;
      }

      case ".txt":
      case ".md": {
        extractedText = await fs.readFile(filePath, "utf-8");
        break;
      }

      default:
        throw new Error("Unsupported document format.");
    }

    extractedText = extractedText
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (!extractedText) {
      throw new Error("No readable text found in this document.");
    }

    return extractedText;
  } catch (error) {
    console.error("Text extraction failed:", error);
    throw new Error(
      `Unable to extract text from ${path.basename(filePath)}.`
    );
  }
};

module.exports = { extractText };
