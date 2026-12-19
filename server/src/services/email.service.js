
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const sendPasswordResetEmail = async (email, otp) => {
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: email,
    subject: "SecondBrain - Password Reset OTP",
    text: `Your SecondBrain password reset OTP is ${otp}. It expires in 10 minutes. Do not share this OTP with anyone.`,
    html: `
      <div style="font-family:Arial,sans-serif;padding:24px">
        <h2>SecondBrain Password Reset</h2>
        <p>Use the following OTP to reset your password:</p>
        <h1 style="letter-spacing:8px">${otp}</h1>
        <p>This OTP expires in 10 minutes.</p>
        <p>If you did not request this, please ignore this email.</p>
      </div>
    `,
  });
};

module.exports = { sendPasswordResetEmail };
