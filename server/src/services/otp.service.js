
const crypto = require("crypto");

const generateOTP = () =>
  crypto.randomInt(100000, 1000000).toString();

const hashOTP = (otp) =>
  crypto.createHash("sha256").update(otp).digest("hex");

module.exports = { generateOTP, hashOTP };
