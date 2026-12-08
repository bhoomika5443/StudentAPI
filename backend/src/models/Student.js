const mongoose = require('mongoose');

const markSchema = new mongoose.Schema({
  subject: {
    type: String,
    required: true,
    trim: true
  },
  score: {
    type: Number,
    required: true
  }
}, { _id: false });

const studentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  rollNumber: {
    type: String,
    unique: true,
    sparse: true,
    trim: true
  },
  email: {
    type: String,
    unique: true,
    sparse: true,
    lowercase: true,
    trim: true,
    maxlength: 254,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Email must be valid.']
  },
  marks: {
    type: [markSchema],
    default: []
  },
  enrolledAt: {
    type: Date,
    default: Date.now
  },
  isActive: {
    type: Boolean,
    default: true
  }
});

module.exports = mongoose.model('Student', studentSchema);
