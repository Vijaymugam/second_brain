require("dotenv").config();

const prisma = require("../config/prisma");

const testDatabase = async () => {
  try {
    await prisma.$connect();

    const result = await prisma.$queryRaw`SELECT 1 AS connected`;

    console.log("================================");
    console.log("DATABASE CONNECTION SUCCESSFUL");
    console.log("================================");
    console.log(result);
  } catch (error) {
    console.error("DATABASE CONNECTION FAILED");
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
};

testDatabase();