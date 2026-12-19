
const prisma = require("../config/prisma");

const DEFAULT_SETTINGS = {
  theme: "dark",
  language: "en",
  notifications: true,
  defaultModel: "llama3.2:3b",
  embeddingModel: "nomic-embed-text:latest",
  temperature: 0.3,
  maxContextChunks: 5,
};

// Get user settings.
const getSettings = async (req, res) => {
  try {
    const settings = await prisma.userSetting.upsert({
      where: {
        userId: req.user.userId,
      },
      update: {},
      create: {
        userId: req.user.userId,
        ...DEFAULT_SETTINGS,
      },
    });

    return res.status(200).json({
      success: true,
      data: settings,
    });
  } catch (error) {
    console.error("Get settings error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve settings.",
    });
  }
};

// Update user settings.
const updateSettings = async (req, res) => {
  try {
    const {
      theme,
      language,
      notifications,
      defaultModel,
      embeddingModel,
      temperature,
      maxContextChunks,
    } = req.body || {};

    const data = {};

    if (theme !== undefined) {
      if (!["dark", "light", "system"].includes(theme)) {
        return res.status(400).json({
          success: false,
          message: "Invalid theme.",
        });
      }
      data.theme = theme;
    }

    if (language !== undefined) {
      if (
        typeof language !== "string" ||
        !/^[a-z]{2}(-[A-Z]{2})?$/.test(language)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid language.",
        });
      }
      data.language = language;
    }

    if (notifications !== undefined) {
      if (typeof notifications !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "Notifications must be true or false.",
        });
      }
      data.notifications = notifications;
    }

    if (defaultModel !== undefined) {
      if (typeof defaultModel !== "string" || !defaultModel.trim()) {
        return res.status(400).json({
          success: false,
          message: "Invalid default model.",
        });
      }
      data.defaultModel = defaultModel.trim();
    }

    if (embeddingModel !== undefined) {
      if (typeof embeddingModel !== "string" || !embeddingModel.trim()) {
        return res.status(400).json({
          success: false,
          message: "Invalid embedding model.",
        });
      }
      data.embeddingModel = embeddingModel.trim();
    }

    if (temperature !== undefined) {
      const value = Number(temperature);

      if (!Number.isFinite(value) || value < 0 || value > 2) {
        return res.status(400).json({
          success: false,
          message: "Temperature must be between 0 and 2.",
        });
      }

      data.temperature = value;
    }

    if (maxContextChunks !== undefined) {
      const value = Number(maxContextChunks);

      if (
        !Number.isInteger(value) ||
        value < 1 ||
        value > 20
      ) {
        return res.status(400).json({
          success: false,
          message: "Context chunks must be between 1 and 20.",
        });
      }

      data.maxContextChunks = value;
    }

    const settings = await prisma.userSetting.upsert({
      where: {
        userId: req.user.userId,
      },
      update: data,
      create: {
        userId: req.user.userId,
        ...DEFAULT_SETTINGS,
        ...data,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Settings updated successfully.",
      data: settings,
    });
  } catch (error) {
    console.error("Update settings error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update settings.",
    });
  }
};

module.exports = {
  getSettings,
  updateSettings,
};
