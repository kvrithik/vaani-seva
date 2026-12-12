const mongoose = require('mongoose');

const historySchema = new mongoose.Schema(
  {
    serviceId: { type: String, required: true },
    serviceTitle: { type: String, required: true, maxlength: 160 },
    actionType: { type: String, enum: ['view', 'voice', 'search'], required: true },
    languageUsed: { type: String, enum: ['en', 'hi', 'kn', 'ta', 'mixed'], required: true },
    searchedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    emailOrPhone: { type: String, required: true, unique: true, trim: true, maxlength: 120 },
    passwordHash: { type: String, required: true },
    preferredLanguage: {
      type: String,
      enum: ['en', 'hi', 'kn', 'ta', 'mixed'],
      default: 'mixed'
    },
    avatarUrl: { type: String, default: '', maxlength: 120000 },
    searchHistory: { type: [historySchema], default: [] }
  },
  { timestamps: true }
);

userSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.passwordHash;
    return ret;
  }
});

module.exports = mongoose.model('User', userSchema);
