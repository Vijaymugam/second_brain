
const express = require("express");
const router = express.Router();

const authenticate = require("../middleware/auth.middleware");
const upload = require("../config/multer");

const {
  uploadDocument,
  listDocuments,
  getDocumentById,
  deleteDocument,
  downloadDocument,
  reprocessDocument
} = require("../controllers/document.controller");

router.use(authenticate);

router.get("/", listDocuments);
router.get("/:id", getDocumentById);
router.post("/upload", upload.single("document"), uploadDocument);
router.delete("/:id", deleteDocument);
router.get("/:id/download", downloadDocument);
router.post("/:id/reprocess", reprocessDocument);

module.exports = router;
