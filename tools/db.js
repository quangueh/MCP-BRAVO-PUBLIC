// Loads local DB credentials from git-ignored db.config.local.json.
// Copy db.config.example.json -> db.config.local.json and fill real values.
// NEVER commit db.config.local.json.
const fs = require('fs');
const path = require('path');

const cfgPath = path.join(__dirname, 'db.config.local.json');
if (!fs.existsSync(cfgPath)) {
  console.error('Missing db.config.local.json. Copy db.config.example.json, fill credentials, retry.');
  process.exit(1);
}
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));

function getBaseConfig() {
  return {
    server: cfg.server,
    port: Number(cfg.port) || 1433,
    user: cfg.user,
    password: cfg.password,
    options: cfg.options || { trustServerCertificate: true, encrypt: false },
    requestTimeout: cfg.requestTimeout || 300000,
    connectionTimeout: cfg.connectionTimeout || 30000
  };
}

function getDatabases() {
  const d = cfg.databases || {};
  const list = [d.config, d.data].filter(Boolean);
  if (!list.length) {
    console.error('Set databases.config and databases.data in db.config.local.json');
    process.exit(1);
  }
  return { config: d.config, data: d.data, all: list };
}

module.exports = { ...cfg, getBaseConfig, getDatabases };
