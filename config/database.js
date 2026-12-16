import mysql from "mysql2/promise";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";

dotenv.config();

const sslConfig = process.env.DB_SSL === "true"
  ? {
      ca: fs.readFileSync(
        path.resolve(process.cwd(), process.env.DB_SSL_CA)
      ),
      rejectUnauthorized: true,
    }
  : undefined;

const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: sslConfig,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

export default db;
