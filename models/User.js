const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true, minlength: 2, maxlength: 50 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  mobile: { type: String, trim: true },
  dob: { type: String, trim: true }
}, {
  timestamps: true
})

module.exports = mongoose.model('User', userSchema)
