const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const User = require('../models/User');

const localDbPath = path.join(__dirname, '..', 'data', 'local_users.json');

function readLocalUsers() {
  try {
    if (!fs.existsSync(localDbPath)) {
      fs.writeFileSync(localDbPath, JSON.stringify([]), 'utf8');
      return [];
    }
    const data = fs.readFileSync(localDbPath, 'utf8');
    return JSON.parse(data) || [];
  } catch (e) {
    return [];
  }
}

function writeLocalUsers(users) {
  try {
    fs.writeFileSync(localDbPath, JSON.stringify(users, null, 2), 'utf8');
  } catch (e) {
    console.error('Failed to write local users:', e);
  }
}

function wrapLocalUser(u) {
  if (!u) return null;
  return {
    ...u,
    id: u._id || u.id,
    markModified: () => {},
    async save() {
      const users = readLocalUsers();
      const idx = users.findIndex(item => item.id === this.id || item._id === this.id);
      if (idx !== -1) {
        users[idx] = { ...this };
        writeLocalUsers(users);
      }
      return this;
    }
  };
}

const db = {
  isMongoActive() {
    return mongoose.connection.readyState === 1;
  },

  async findUserByAccount(account) {
    if (this.isMongoActive()) {
      return await User.findOne({ emailOrPhone: account });
    }
    const users = readLocalUsers();
    const found = users.find(u => u.emailOrPhone === account);
    return found ? wrapLocalUser(found) : null;
  },

  async findUserById(id) {
    if (this.isMongoActive()) {
      return await User.findById(id);
    }
    const users = readLocalUsers();
    const found = users.find(u => (u.id || u._id) === String(id));
    return found ? wrapLocalUser(found) : null;
  },

  async createUser(data) {
    if (this.isMongoActive()) {
      return await User.create(data);
    }
    const users = readLocalUsers();
    const newUser = {
      id: 'usr_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
      name: data.name,
      emailOrPhone: data.emailOrPhone,
      passwordHash: data.passwordHash,
      preferredLanguage: data.preferredLanguage || 'mixed',
      avatarUrl: data.avatarUrl || '',
      searchHistory: [],
      createdAt: new Date().toISOString()
    };
    users.push(newUser);
    writeLocalUsers(users);
    return wrapLocalUser(newUser);
  }
};

module.exports = db;
