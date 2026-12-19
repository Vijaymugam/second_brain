const express = require("express");
const router = express.Router();

const passwordController = require("../controllers/password.controller");

router.post("/forgot", passwordController.forgotPassword);
router.post("/reset", passwordController.resetPassword);

module.exports = router;