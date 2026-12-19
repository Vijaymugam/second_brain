
const fs = require("fs/promises");
const fsConstants = require("fs").constants;
const path = require("path");

const prisma = require("../config/prisma");
const { extractText } = require("../services/textExtractor.service");
const { chunkText } = require("../services/chunk.service");
const {
  generateEmbeddings,
} = require("../services/embedding.service");



const uploadDocument = async (req, res) => {
  let document = null;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a document to upload.",
      });
    }

    const userId = req.user.userId;
    const file = req.file;

    // Create document record.
    document = await prisma.document.create({
      data: {
        userId,
        name: path.parse(file.originalname).name,
        originalName: file.originalname,
        mimeType: file.mimetype,
        extension: path.extname(file.originalname).toLowerCase(),
        size: BigInt(file.size),
        storagePath: file.path,
        status: "PROCESSING",
      },
    });

    // Extract document text.
    const extractedText = await extractText(
      file.path,
      file.mimetype
    );

    // Split extracted text into chunks.
    const chunks = chunkText(extractedText, 1000, 200);

    // Generate an embedding for every chunk.
    console.log(`Generating embeddings for ${chunks.length} chunks...`);

    const embeddings = await generateEmbeddings(
      chunks.map((chunk) => chunk.content)
    );

    console.log("Embedding generation completed.");

    // Save document and embeddings atomically.
    await prisma.$transaction(async (tx) => {
      await tx.document.update({
        where: { id: document.id },
        data: {
          extractedText,
          status: "READY",
          errorMessage: null,
        },
      });

      if (chunks.length > 0) {
        await tx.documentChunk.createMany({
          data: chunks.map((chunk, index) => ({
            documentId: document.id,
            chunkIndex: chunk.chunkIndex,
            content: chunk.content,
            tokenCount: chunk.tokenCount,
            embedding: embeddings[index],
          })),
        });
      }
    });

    return res.status(201).json({
      success: true,
      message: "Document uploaded and processed successfully.",
      data: {
        id: document.id,
        name: document.name,
        originalName: document.originalName,
        mimeType: document.mimeType,
        extension: document.extension,
        size: Number(document.size),
        status: "READY",
        totalChunks: chunks.length,
        totalEmbeddings: embeddings.length,
        createdAt: document.createdAt,
      },
    });
  } catch (error) {
    console.error("Document upload error:", error);

    if (document) {
      try {
        await prisma.document.update({
          where: { id: document.id },
          data: {
            status: "FAILED",
            errorMessage: "Document processing failed.",
          },
        });
      } catch (updateError) {
        console.error(
          "Failed to update document status:",
          updateError
        );
      }
    } else if (req.file) {
      await fs.unlink(req.file.path).catch(() => {});
    }

    return res.status(500).json({
      success: false,
      message: "Unable to upload or process the document.",
    });
  }
};



const listDocuments = async (req, res) => {
  try {
    const userId = req.user.userId;

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, parseInt(req.query.limit, 10) || 10)
    );

    const search = req.query.search?.trim();
    const status = req.query.status?.trim().toUpperCase();

    const allowedStatuses = [
      "UPLOADED",
      "PROCESSING",
      "READY",
      "FAILED",
    ];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid document status.",
      });
    }

    const where = {
      userId,
      ...(search && {
        OR: [
          {
            name: {
              contains: search,
            },
          },
          {
            originalName: {
              contains: search,
            },
          },
        ],
      }),
      ...(status && { status }),
    };

    const [documents, totalDocuments] = await Promise.all([
      prisma.document.findMany({
        where,
        orderBy: {
          createdAt: "desc",
        },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          originalName: true,
          mimeType: true,
          extension: true,
          size: true,
          status: true,
          errorMessage: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: {
              chunks: true,
            },
          },
        },
      }),

      prisma.document.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Documents retrieved successfully.",
      data: documents.map((document) => ({
        ...document,
        size: Number(document.size),
        totalChunks: document._count.chunks,
        _count: undefined,
      })),
      pagination: {
        currentPage: page,
        limit,
        totalDocuments,
        totalPages: Math.ceil(totalDocuments / limit),
      },
    });
  } catch (error) {
    console.error("List documents error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve documents.",
    });
  }
};


const getDocumentById = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Document ID is required.",
      });
    }

    const document = await prisma.document.findFirst({
      where: {
        id,
        userId,
      },
      select: {
        id: true,
        name: true,
        originalName: true,
        mimeType: true,
        extension: true,
        size: true,
        status: true,
        errorMessage: true,
        createdAt: true,
        updatedAt: true,
        extractedText: true,
        _count: {
          select: {
            chunks: true,
          },
        },
      },
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Document retrieved successfully.",
    data: {
  id: document.id,
  name: document.name,
  originalName: document.originalName,
  mimeType: document.mimeType,
  extension: document.extension,
  size: Number(document.size),
  status: document.status,
  errorMessage: document.errorMessage,
  createdAt: document.createdAt,
  updatedAt: document.updatedAt,
  extractedTextPreview: document.extractedText
    ? document.extractedText.slice(0, 2000)
    : null,
  extractedTextLength: document.extractedText?.length || 0,
  totalChunks: document._count.chunks,
},
    });
  } catch (error) {
    console.error("Get document error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve document.",
    });
  }
};


const deleteDocument = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { id } = req.params;

    const document = await prisma.document.findFirst({
      where: {
        id,
        userId,
      },
      select: {
        id: true,
        storagePath: true,
      },
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found.",
      });
    }

    // Delete database records first.
    // Prisma relations should cascade to document chunks.
    await prisma.document.delete({
      where: {
        id: document.id,
      },
    });

    // Remove the physical file.
   

    try {
      await fs.unlink(document.storagePath);
    } catch (fileError) {
      if (fileError.code !== "ENOENT") {
        console.error("File deletion failed:", fileError.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: "Document deleted successfully.",
    });
  } catch (error) {
    console.error("Delete document error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete document.",
    });
  }
};

const downloadDocument = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { id } = req.params;

    const document = await prisma.document.findFirst({
      where: {
        id,
        userId,
      },
      select: {
        originalName: true,
        storagePath: true,
      },
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found.",
      });
    }

    const resolvedPath = path.resolve(document.storagePath);
    const uploadDirectory = path.resolve(
      process.cwd(),
      "uploads",
      "documents"
    );

    // Ensure the stored path remains inside document storage.
    if (
      !resolvedPath.startsWith(uploadDirectory + path.sep) &&
      resolvedPath !== uploadDirectory
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid document storage path.",
      });
    }

    await fs.access(resolvedPath, fsConstants.R_OK);

    return res.download(
      resolvedPath,
      path.basename(document.originalName)
    );
  } catch (error) {
    if (error.code === "ENOENT") {
      return res.status(404).json({
        success: false,
        message: "Stored document file not found.",
      });
    }

    console.error("Download document error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to download document.",
    });
  }
};


const reprocessDocument = async (req, res) => {
  const userId = req.user.userId;
  const { id } = req.params;

  try {
    const document = await prisma.document.findFirst({
      where: {
        id,
        userId,
      },
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found.",
      });
    }

    if (document.status === "PROCESSING") {
      return res.status(409).json({
        success: false,
        message: "Document is already being processed.",
      });
    }

    // Confirm original file exists.
    await fs.access(document.storagePath);

    // Mark document as processing.
    await prisma.document.update({
      where: { id },
      data: {
        status: "PROCESSING",
        errorMessage: null,
      },
    });

    // Extract document text again.
    const extractedText = await extractText(
      document.storagePath,
      document.mimeType
    );

    // Generate chunks.
    const chunks = chunkText(extractedText, 1000, 200);

    // Generate embeddings.
    console.log(`Regenerating ${chunks.length} embeddings...`);

    const embeddings = await generateEmbeddings(
      chunks.map((chunk) => chunk.content)
    );

    // Replace old chunks and save new embeddings.
    await prisma.$transaction(async (tx) => {
      await tx.documentChunk.deleteMany({
        where: { documentId: id },
      });

      await tx.document.update({
        where: { id },
        data: {
          extractedText,
          status: "READY",
          errorMessage: null,
        },
      });

      if (chunks.length > 0) {
        await tx.documentChunk.createMany({
          data: chunks.map((chunk, index) => ({
            documentId: id,
            chunkIndex: chunk.chunkIndex,
            content: chunk.content,
            tokenCount: chunk.tokenCount,
            embedding: embeddings[index],
          })),
        });
      }
    });

    return res.status(200).json({
      success: true,
      message: "Document reprocessed successfully.",
      data: {
        id,
        status: "READY",
        totalChunks: chunks.length,
        totalEmbeddings: embeddings.length,
      },
    });
  } catch (error) {
    console.error("Reprocess document error:", error);

    await prisma.document.updateMany({
      where: {
        id,
        userId,
      },
      data: {
        status: "FAILED",
        errorMessage: "Document reprocessing failed.",
      },
    }).catch(console.error);

    return res.status(500).json({
      success: false,
      message: "Unable to reprocess document.",
    });
  }
};


module.exports = {
  uploadDocument,
  listDocuments,
  getDocumentById,
  deleteDocument,
  downloadDocument,
  reprocessDocument
};
