
const prisma = require("../config/prisma");

const {
  generateRAGResponse,
} = require("../services/rag.service");

// Create a new conversation.
const createConversation = async (req, res) => {
  try {
    const { title } = req.body || {};

    const conversation = await prisma.conversation.create({
      data: {
        userId: req.user.userId,
        title:
          typeof title === "string" && title.trim()
            ? title.trim().slice(0, 150)
            : "New Conversation",
      },
    });

    return res.status(201).json({
      success: true,
      message: "Conversation created successfully.",
      data: conversation,
    });
  } catch (error) {
    console.error("Create conversation error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create conversation.",
    });
  }
};

// Get all conversations belonging to the logged-in user.
const listConversations = async (req, res) => {
  try {
    const conversations = await prisma.conversation.findMany({
      where: {
        userId: req.user.userId,
      },
      orderBy: {
        updatedAt: "desc",
      },
      include: {
        _count: {
          select: {
            messages: true,
          },
        },
      },
    });

    return res.status(200).json({
      success: true,
      data: conversations,
    });
  } catch (error) {
    console.error("List conversations error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve conversations.",
    });
  }
};

// Get messages from a particular conversation.
const getConversationMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;

    const conversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        userId: req.user.userId,
      },
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const messages = await prisma.message.findMany({
      where: {
        conversationId,
      },
      orderBy: {
        createdAt: "asc",
      },
      include: {
        sources: {
          include: {
            document: {
              select: {
                id: true,
                originalName: true,
              },
            },
          },
          orderBy: {
            position: "asc",
          },
        },
      },
    });

    return res.status(200).json({
      success: true,
      data: {
        conversation,
        messages,
      },
    });
  } catch (error) {
    console.error("Get conversation messages error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve conversation messages.",
    });
  }
};

// Send a message and generate an AI response.
const sendMessage = async (req, res) => {
  try {
    const { conversationId, message } = req.body || {};

    const userId = req.user.userId;

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message is required.",
      });
    }

    const question = message.trim();

    if (question.length > 10000) {
      return res.status(400).json({
        success: false,
        message: "Message cannot exceed 10,000 characters.",
      });
    }

    let conversation;

    // Use an existing conversation or create a new one.
    if (conversationId) {
      conversation = await prisma.conversation.findFirst({
        where: {
          id: conversationId,
          userId,
        },
      });

      if (!conversation) {
        return res.status(404).json({
          success: false,
          message: "Conversation not found.",
        });
      }
    } else {
      conversation = await prisma.conversation.create({
        data: {
          userId,
          title: question.slice(0, 60),
        },
      });
    }

    // Load recent conversation history before saving this question.
    const previousMessages = await prisma.message.findMany({
      where: {
        conversationId: conversation.id,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 6,
    });

    const conversationHistory = previousMessages
      .reverse()
      .filter((item) => ["USER", "ASSISTANT"].includes(item.role))
      .map((item) => ({
        role: item.role.toLowerCase(),
        content: item.content,
      }));

    // Save the user's message.
    const userMessage = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: "USER",
        content: question,
      },
    });

    // Generate the answer using vector search and Ollama.
    const aiResponse = await generateRAGResponse({
      userId,
      question,
      conversationHistory,
      topK: 5,
    });

    // Save the AI response and its document sources.
    const assistantMessage = await prisma.$transaction(
      async (tx) => {
        const savedMessage = await tx.message.create({
          data: {
            conversationId: conversation.id,
            role: "ASSISTANT",
            content: aiResponse.answer,
            model: aiResponse.model,
            promptTokens: aiResponse.promptTokens,
            completionTokens: aiResponse.completionTokens,
          },
        });

        if (aiResponse.sources.length > 0) {
          await tx.messageSource.createMany({
            data: aiResponse.sources.map((source) => ({
              messageId: savedMessage.id,
              documentId: source.documentId,
              chunkId: source.chunkId,
              position: source.position,
              relevanceScore: source.relevanceScore,
              excerpt: source.excerpt,
            })),
          });
        }

        return savedMessage;
      }
    );

    // Update conversation activity timestamp.
    await prisma.conversation.update({
      where: {
        id: conversation.id,
      },
      data: {
        updatedAt: new Date(),
      },
    });

    return res.status(200).json({
      success: true,
      message: "AI response generated successfully.",
      data: {
        conversationId: conversation.id,
        userMessage,
        assistantMessage,
        answer: aiResponse.answer,
        sources: aiResponse.sources,
        model: aiResponse.model,
        usage: {
          promptTokens: aiResponse.promptTokens,
          completionTokens: aiResponse.completionTokens,
        },
      },
    });
  } catch (error) {
    console.error("Send message error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to generate AI response.",
    });
  }
};

// Delete a conversation.
const deleteConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;

    const conversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        userId: req.user.userId,
      },
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    await prisma.conversation.delete({
      where: {
        id: conversationId,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Conversation deleted successfully.",
    });
  } catch (error) {
    console.error("Delete conversation error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete conversation.",
    });
  }
};

// Rename a conversation.
const renameConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { title } = req.body || {};

    if (!title || typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "A valid conversation title is required.",
      });
    }

    const conversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        userId: req.user.userId,
      },
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const updatedConversation = await prisma.conversation.update({
      where: { id: conversationId },
      data: {
        title: title.trim().slice(0, 150),
      },
    });

    return res.status(200).json({
      success: true,
      message: "Conversation renamed successfully.",
      data: updatedConversation,
    });
  } catch (error) {
    console.error("Rename conversation error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to rename conversation.",
    });
  }
};

// Pin or unpin a conversation.
const togglePinConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { isPinned } = req.body || {};

    if (typeof isPinned !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isPinned must be true or false.",
      });
    }

    const conversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        userId: req.user.userId,
      },
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const updatedConversation = await prisma.conversation.update({
      where: { id: conversationId },
      data: { isPinned },
    });

    return res.status(200).json({
      success: true,
      message: isPinned
        ? "Conversation pinned successfully."
        : "Conversation unpinned successfully.",
      data: updatedConversation,
    });
  } catch (error) {
    console.error("Pin conversation error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update conversation.",
    });
  }
};

// Search conversations by title.
const searchConversations = async (req, res) => {
  try {
    const search = req.query.search?.trim();

    if (!search) {
      return res.status(400).json({
        success: false,
        message: "Search query is required.",
      });
    }

    const conversations = await prisma.conversation.findMany({
      where: {
        userId: req.user.userId,
        title: {
          contains: search,
        },
      },
      orderBy: {
        updatedAt: "desc",
      },
      take: 20,
    });

    return res.status(200).json({
      success: true,
      data: conversations,
    });
  } catch (error) {
    console.error("Search conversations error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to search conversations.",
    });
  }
};

module.exports = {
  createConversation,
  listConversations,
  getConversationMessages,
  sendMessage,
  deleteConversation,
  renameConversation,
  togglePinConversation,
  searchConversations,
};