require('dotenv').config()
const express = require('express')
const cors = require('cors')
const connectDB = require('./config/database')
const authRoutes = require('./routes/authRoutes')
const blogRoutes = require('./routes/blogRoutes')
const { optionalAuth } = require('./middleware/auth')
const { getStats } = require('./controllers/blogController')

if (!process.env.JWT_SECRET) {
  console.error('Fatal error: JWT_SECRET environment variable is not set')
  process.exit(1)
}

const app = express()

// Connect to MongoDB when running as main server
if (require.main === module) {
  connectDB()
}

// Configurable CORS origins
const defaultOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5175',
  'http://127.0.0.1:5175',
  'https://bloggergo-front.vercel.app',
  'https://blogging.adithvc.online'
]
const envOrigins = (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || '')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean)
const allowedOrigins = new Set([...defaultOrigins, ...envOrigins])

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (curl, mobile apps, server-to-server)
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true)
    }
    return callback(new Error('Not allowed by CORS'))
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}))

app.use(express.json({ limit: '1mb' }))

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`)
  next()
})

// Routes
app.use('/api', authRoutes)
app.use('/api/blogs', blogRoutes)
app.get('/api/stats', optionalAuth, getStats)

// Health check endpoint
app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }))

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' })
})

// Global error handler
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ message: 'Invalid JSON payload' })
  }
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ message: 'Origin not allowed by CORS' })
  }
  console.error('Unhandled error:', err)
  res.status(500).json({ message: 'Internal server error' })
})

if (require.main === module) {
  // Keep-alive ping only when BACKEND_URL is explicitly configured
  if (process.env.BACKEND_URL) {
    setInterval(() => {
      fetch(`${process.env.BACKEND_URL}/health`)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          console.log('Keep-alive ping sent')
        })
        .catch(err => console.error('Keep-alive ping failed:', err.message))
    }, 14 * 60 * 1000)
  }

  const PORT = process.env.PORT || 5000
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`)
  }).on('error', (err) => {
    console.error('Server error:', err)
    process.exit(1)
  })
}

module.exports = app
