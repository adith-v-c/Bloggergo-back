const mongoose = require('mongoose')
const Blog = require('../models/Blog')
const User = require('../models/User')

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id)

const getAllBlogs = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1)
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20))
    const skip = (page - 1) * limit

    const [blogs, total] = await Promise.all([
      Blog.find()
        .populate('author', 'username email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Blog.countDocuments()
    ])

    res.json({
      blogs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

const getUserBlogs = async (req, res) => {
  try {
    const blogs = await Blog.find({ author: req.userId }).sort({ createdAt: -1 })
    res.json(blogs)
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

const getBlogById = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid blog ID' })
    }

    const blog = await Blog.findById(req.params.id).populate('author', 'username email')
    if (!blog) {
      return res.status(404).json({ message: 'Blog not found' })
    }

    res.json(blog)
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

const searchBlogs = async (req, res) => {
  try {
    const { query } = req.query
    if (typeof query !== 'string' || !query.trim()) {
      return res.json([])
    }

    const safePattern = escapeRegex(query.trim())
    const regex = { $regex: safePattern, $options: 'i' }

    const users = await User.find({ username: regex }).select('_id')
    const userIds = users.map(u => u._id)

    const blogs = await Blog.find({
      $or: [
        { title: regex },
        { content: regex },
        ...(userIds.length ? [{ author: { $in: userIds } }] : [])
      ]
    })
      .populate('author', 'username email')
      .sort({ createdAt: -1 })

    res.json(blogs)
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

const createBlog = async (req, res) => {
  try {
    const { title, content } = req.body || {}
    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ message: 'Blog title is required' })
    }
    if (typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ message: 'Blog content is required' })
    }

    const blog = new Blog({
      title: title.trim(),
      content: content.trim(),
      author: req.userId
    })

    await blog.save()
    res.status(201).json(blog)
  } catch (error) {
    res.status(400).json({ message: error.message })
  }
}

const updateBlog = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid blog ID' })
    }

    const { title, content } = req.body || {}
    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ message: 'Blog title is required' })
    }
    if (typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ message: 'Blog content is required' })
    }

    const blog = await Blog.findOneAndUpdate(
      { _id: req.params.id, author: req.userId },
      { title: title.trim(), content: content.trim(), lastUpdated: new Date() },
      { new: true, runValidators: true }
    )

    if (!blog) return res.status(404).json({ message: 'Blog not found' })
    res.json(blog)
  } catch (error) {
    res.status(400).json({ message: error.message })
  }
}

const deleteBlog = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid blog ID' })
    }

    const blog = await Blog.findOneAndDelete({ _id: req.params.id, author: req.userId })
    if (!blog) return res.status(404).json({ message: 'Blog not found' })
    res.json({ message: 'Blog deleted' })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

const getStats = async (req, res) => {
  try {
    const [totalBlogs, userBlogs] = await Promise.all([
      Blog.countDocuments(),
      req.userId ? Blog.countDocuments({ author: req.userId }) : Promise.resolve(0)
    ])

    res.json({
      userBlogs,
      totalBlogs
    })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

const getAuthors = async (req, res) => {
  try {
    const aggregated = await Blog.aggregate([
      {
        $group: {
          _id: '$author',
          latestBlogDate: { $max: '$createdAt' },
          blogCount: { $sum: 1 }
        }
      },
      { $sort: { latestBlogDate: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'authorInfo'
        }
      },
      { $unwind: '$authorInfo' }
    ])

    const today = new Date()
    const authorsWithAge = aggregated.map((entry) => {
      let age = null
      if (entry.authorInfo.dob) {
        const birthDate = new Date(entry.authorInfo.dob)
        if (!Number.isNaN(birthDate.getTime())) {
          age = today.getFullYear() - birthDate.getFullYear()
          const monthDiff = today.getMonth() - birthDate.getMonth()
          if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            age--
          }
        }
      }

      return {
        username: entry.authorInfo.username,
        age,
        latestBlogDate: entry.latestBlogDate,
        blogCount: entry.blogCount
      }
    })

    res.json(authorsWithAge)
  } catch (error) {
    console.error('Authors endpoint error:', error)
    res.status(500).json({ message: error.message })
  }
}

module.exports = {
  getAllBlogs,
  getUserBlogs,
  getBlogById,
  createBlog,
  updateBlog,
  deleteBlog,
  getStats,
  searchBlogs,
  getAuthors
}
