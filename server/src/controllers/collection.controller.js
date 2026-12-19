
const prisma = require("../config/prisma");

// Create a collection.
const createCollection = async (req, res) => {
  try {
    const { name, description, color } = req.body || {};

    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Collection name is required.",
      });
    }

    const collection = await prisma.collection.create({
      data: {
        userId: req.user.userId,
        name: name.trim().slice(0, 100),
        description:
          typeof description === "string"
            ? description.trim()
            : null,
        color:
          typeof color === "string" && color.trim()
            ? color.trim()
            : "#8c78f7",
      },
    });

    return res.status(201).json({
      success: true,
      message: "Collection created successfully.",
      data: collection,
    });
  } catch (error) {
    console.error("Create collection error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create collection.",
    });
  }
};

// Get all collections belonging to the user.
const listCollections = async (req, res) => {
  try {
    const collections = await prisma.collection.findMany({
      where: {
        userId: req.user.userId,
      },
      orderBy: {
        createdAt: "desc",
      },
      include: {
        _count: {
          select: {
            documents: true,
          },
        },
      },
    });

    return res.status(200).json({
      success: true,
      data: collections,
    });
  } catch (error) {
    console.error("List collections error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve collections.",
    });
  }
};

// Get one collection and its documents.
const getCollectionById = async (req, res) => {
  try {
    const { collectionId } = req.params;

    const collection = await prisma.collection.findFirst({
      where: {
        id: collectionId,
        userId: req.user.userId,
      },
      include: {
        documents: {
          include: {
            document: true,
          },
        },
      },
    });

    if (!collection) {
      return res.status(404).json({
        success: false,
        message: "Collection not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: collection,
    });
  } catch (error) {
    console.error("Get collection error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve collection.",
    });
  }
};

// Update collection details.
const updateCollection = async (req, res) => {
  try {
    const { collectionId } = req.params;
    const { name, description, color } = req.body || {};

    const existing = await prisma.collection.findFirst({
      where: {
        id: collectionId,
        userId: req.user.userId,
      },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Collection not found.",
      });
    }

    const data = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Collection name cannot be empty.",
        });
      }
      data.name = name.trim().slice(0, 100);
    }

    if (description !== undefined) {
      data.description =
        typeof description === "string"
          ? description.trim()
          : null;
    }

    if (color !== undefined) {
      data.color =
        typeof color === "string" && color.trim()
          ? color.trim()
          : "#8c78f7";
    }

    const updated = await prisma.collection.update({
      where: { id: collectionId },
      data,
    });

    return res.status(200).json({
      success: true,
      message: "Collection updated successfully.",
      data: updated,
    });
  } catch (error) {
    console.error("Update collection error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update collection.",
    });
  }
};

// Delete a collection (documents themselves are preserved).
const deleteCollection = async (req, res) => {
  try {
    const { collectionId } = req.params;

    const existing = await prisma.collection.findFirst({
      where: {
        id: collectionId,
        userId: req.user.userId,
      },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Collection not found.",
      });
    }

    await prisma.collection.delete({
      where: { id: collectionId },
    });

    return res.status(200).json({
      success: true,
      message: "Collection deleted successfully.",
    });
  } catch (error) {
    console.error("Delete collection error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete collection.",
    });
  }
};

// Add a document to a collection.
const addDocumentToCollection = async (req, res) => {
  try {
    const { collectionId } = req.params;
    const { documentId } = req.body || {};

    if (!documentId) {
      return res.status(400).json({
        success: false,
        message: "Document ID is required.",
      });
    }

    const [collection, document] = await Promise.all([
      prisma.collection.findFirst({
        where: {
          id: collectionId,
          userId: req.user.userId,
        },
      }),
      prisma.document.findFirst({
        where: {
          id: documentId,
          userId: req.user.userId,
        },
      }),
    ]);

    if (!collection || !document) {
      return res.status(404).json({
        success: false,
        message: "Collection or document not found.",
      });
    }

    await prisma.collectionDocument.upsert({
      where: {
        collectionId_documentId: {
          collectionId,
          documentId,
        },
      },
      update: {},
      create: {
        collectionId,
        documentId,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Document added to collection successfully.",
    });
  } catch (error) {
    console.error("Add document to collection error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to add document to collection.",
    });
  }
};

// Remove a document from a collection.
const removeDocumentFromCollection = async (req, res) => {
  try {
    const { collectionId, documentId } = req.params;

    const collection = await prisma.collection.findFirst({
      where: {
        id: collectionId,
        userId: req.user.userId,
      },
    });

    if (!collection) {
      return res.status(404).json({
        success: false,
        message: "Collection not found.",
      });
    }

    const result = await prisma.collectionDocument.deleteMany({
      where: {
        collectionId,
        documentId,
      },
    });

    if (result.count === 0) {
      return res.status(404).json({
        success: false,
        message: "Document is not in this collection.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Document removed from collection successfully.",
    });
  } catch (error) {
    console.error("Remove document from collection error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to remove document from collection.",
    });
  }
};

module.exports = {
  createCollection,
  listCollections,
  getCollectionById,
  updateCollection,
  deleteCollection,
  addDocumentToCollection,
  removeDocumentFromCollection,
};
