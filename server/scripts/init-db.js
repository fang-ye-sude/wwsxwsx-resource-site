const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const { config } = require('../src/config');

async function run() {
  const { host, port, user, password, database } = config.mysql;

  if (!host || !user || !database) {
    throw new Error('请先在 server/.env 中配置 MYSQL_HOST、MYSQL_USER、MYSQL_DATABASE');
  }

  const databaseName = String(database).replace(/`/g, '``');
  const schemaSql = fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8');
  const seedSql = fs.readFileSync(path.join(__dirname, '..', 'database', 'seed.sql'), 'utf8');

  const connection = await mysql.createConnection({
    host,
    port,
    user,
    password,
    multipleStatements: true,
  });

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    await connection.query(`USE \`${databaseName}\``);
    await connection.query(schemaSql);
    await connection.query(seedSql);

    console.log(`Database initialized successfully: ${database}`);
    console.log('Applied files:');
    console.log('- server/database/schema.sql');
    console.log('- server/database/seed.sql');
  } finally {
    await connection.end();
  }
}

run().catch((error) => {
  console.error('Database initialization failed.');
  console.error(error.message);
  process.exit(1);
});
