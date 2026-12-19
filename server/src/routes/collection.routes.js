
const express = require("express");
const router = express.Router();

const authenticate = require("../middleware/auth.middleware");

const {
  createCollection,
  listCollections,
  getCollectionById,
  updateCollection,
  deleteCollection,
  addDocumentToCollection,
  removeDocumentFromCollection,
} = require("../controllers/collection.controller");

router.use(authenticate);

router.post("/", createCollection);

router.get("/", listCollections);

router.get("/:collectionId", getCollectionById);

router.patch("/:collectionId", updateCollection);

router.delete("/:collectionId", deleteCollection);

router.post("/:collectionId/documents", addDocumentToCollection);

router.delete(
  "/:collectionId/documents/:documentId",
  removeDocumentFromCollection
);

module.exports = router;
