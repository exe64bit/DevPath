require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');

async function seedAdmin() {
  const name = (process.env.ADMIN_NAME || '').trim();
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';

  if (!name || !email || !password) {
    console.error(
      'Missing required environment variables: ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must be set.'
    );
    process.exitCode = 1;
    return;
  }

  if (password.length < 8) {
    console.error('ADMIN_PASSWORD must be at least 8 characters long.');
    process.exitCode = 1;
    return;
  }

  try {
    await connectDB();

    const existing = await User.findOne({ email }).select('+password');
    if (existing) {
      if (existing.role !== 'admin') {
        existing.role = 'admin';
        await existing.save();
        console.log(`[SeedAdmin] Updated existing user "${email}" to admin role.`);
      } else {
        console.log(`[SeedAdmin] Admin account "${email}" already exists. No changes made.`);
      }
      return;
    }

    await User.create({
      name,
      email,
      password,
      role: 'admin'
    });

    console.log(`[SeedAdmin] Created initial admin account for "${email}".`);
  } catch (err) {
    console.error('[SeedAdmin] Failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedAdmin();
