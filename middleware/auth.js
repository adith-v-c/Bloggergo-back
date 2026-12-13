const jwt = require('jsonwebtoken')

const extractToken = (req) => {
  const authHeader = req.header('Authorization')
  if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
    return null
  }
  const token = authHeader.slice(7).trim()
  return token || null
}

const auth = (req, res, next) => {
  const token = extractToken(req)
  if (!token) {
    return res.status(401).json({ message: 'No token provided' })
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    if (!decoded?.userId) {
      return res.status(401).json({ message: 'Invalid token' })
    }
    req.userId = decoded.userId
    next()
  } catch (error) {
    res.status(401).json({ message: 'Invalid or expired token' })
  }
}

const optionalAuth = (req, res, next) => {
  const token = extractToken(req)
  if (!token) {
    return next()
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    if (decoded?.userId) {
      req.userId = decoded.userId
    }
  } catch {
    // Ignore invalid/expired token for optional auth routes
  }
  next()
}

module.exports = auth
module.exports.optionalAuth = optionalAuth
