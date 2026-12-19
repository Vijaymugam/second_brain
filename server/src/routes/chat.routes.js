
const express = require("express");

const router = express.Router();

const authenticate = require("../middleware/auth.middleware");

const {
  createConversation,
  listConversations,
  getConversationMessages,
  sendMessage,
  deleteConversation,
  renameConversation,
  togglePinConversation,
  searchConversations,
} = require("../controllers/chat.controller");

router.use(authenticate);

router.post("/conversations", createConversation);

router.get("/conversations", listConversations);

router.get("/conversations/search", searchConversations);

router.get(
  "/conversations/:conversationId/messages",
  getConversationMessages
);

router.patch(
  "/conversations/:conversationId/rename",
  renameConversation
);

router.patch(
  "/conversations/:conversationId/pin",
  togglePinConversation
);

router.post("/messages", sendMessage);

router.delete(
  "/conversations/:conversationId",
  deleteConversation
);

module.exports = router;
