
const express = require("express");
const router = express.Router();

const authenticate = require("../middleware/auth.middleware");

const {
  getSettings,
  updateSettings,
} = require("../controllers/settings.controller");

router.use(authenticate);

router.get("/", getSettings);

router.patch("/", updateSettings);

module.exports = router;
