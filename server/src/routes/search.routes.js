
const express = require("express");
const router = express.Router();

const authenticate = require("../middleware/auth.middleware");

const {
  semanticSearch,
} = require("../controllers/search.controller");

router.use(authenticate);

router.post("/", semanticSearch);

module.exports = router;
