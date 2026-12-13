const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const User = require('../models/User')

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const formatUser = (user) => ({
  id: user._id,
  username: user.username,
  email: user.email,
  mobile: user.mobile,
  dob: user.dob
})

const handleDuplicateKey = (error, res) => {
  if (error?.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0] || 'field'
    const message = field === 'email'
      ? 'Email is already registered'
      : field === 'username'
        ? 'Username is already taken'
        : `${field} is already in use`
    res.status(409).json({ message })
    return true
  }
  return false
}

const register = async (req, res) => {
  try {
    const { username, email, password, mobile, dob } = req.body || {}

    if (typeof username !== 'string' || username.trim().length < 2) {
      return res.status(400).json({ message: 'Username must be at least 2 characters' })
    }
    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ message: 'Please provide a valid email address' })
    }
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' })
    }

    const normalizedEmail = email.trim().toLowerCase()
    const trimmedUsername = username.trim()
    const hashedPassword = await bcrypt.hash(password, 10)

    const user = new User({
      username: trimmedUsername,
      email: normalizedEmail,
      password: hashedPassword,
      mobile: typeof mobile === 'string' ? mobile.trim() : undefined,
      dob: typeof dob === 'string' ? dob.trim() : undefined
    })

    await user.save()
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' })

    res.status(201).json({
      token,
      user: formatUser(user)
    })
  } catch (error) {
    if (handleDuplicateKey(error, res)) return
    res.status(400).json({ message: error.message })
  }
}

const login = async (req, res) => {
  try {
    const { email, password } = req.body || {}

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ message: 'Email and password are required' })
    }

    const normalizedEmail = email.trim().toLowerCase()
    const user = await User.findOne({ email: normalizedEmail }).select('+password')

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' })

    res.json({
      token,
      user: formatUser(user)
    })
  } catch (error) {
    res.status(400).json({ message: error.message })
  }
}

const updateProfile = async (req, res) => {
  try {
    const { username, mobile, dob } = req.body || {}

    if (typeof username !== 'string' || username.trim().length < 2) {
      return res.status(400).json({ message: 'Username must be at least 2 characters' })
    }

    const updates = {
      username: username.trim(),
      mobile: typeof mobile === 'string' ? mobile.trim() : '',
      dob: typeof dob === 'string' ? dob.trim() : ''
    }

    const user = await User.findByIdAndUpdate(
      req.userId,
      updates,
      { new: true, runValidators: true }
    )

    if (!user) return res.status(404).json({ message: 'User not found' })

    res.json({ user: formatUser(user) })
  } catch (error) {
    if (handleDuplicateKey(error, res)) return
    res.status(400).json({ message: error.message })
  }
}

const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })

    res.json({ user: formatUser(user) })
  } catch (error) {
    res.status(400).json({ message: error.message })
  }
}

module.exports = { register, login, updateProfile, getProfile }
