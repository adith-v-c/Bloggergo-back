const express = require('express')
const {
  getAllBlogs,
  getUserBlogs,
  getBlogById,
  createBlog,
  updateBlog,
  deleteBlog,
  getStats,
  searchBlogs,
  getAuthors
} = require('../controllers/blogController')
const auth = require('../middleware/auth')
const { optionalAuth } = require('../middleware/auth')

const router = express.Router()

router.get('/', getAllBlogs)
router.get('/my', auth, getUserBlogs)
router.get('/search', searchBlogs)
router.get('/authors', getAuthors)
router.get('/stats', optionalAuth, getStats)
router.get('/:id', getBlogById)
router.post('/', auth, createBlog)
router.put('/:id', auth, updateBlog)
router.delete('/:id', auth, deleteBlog)

module.exports = router
