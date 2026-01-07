// ============================================
// SocialHub Backend Server
// File: backend/server.js
// ============================================

const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// ============================================
// MIDDLEWARE
// ============================================

app.use(cors());
app.use(express.json());

// Request logging middleware
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
});

// ============================================
// IN-MEMORY DATABASE
// ============================================

let users = [];
let posts = [];
let follows = [];
let likes = [];
let comments = [];

// ID counters
let userIdCounter = 1;
let postIdCounter = 1;
let commentIdCounter = 1;

// ============================================
// AUTH MIDDLEWARE
// ============================================

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid or expired token' });
        }
        req.user = user;
        next();
    });
};

// ============================================
// AUTHENTICATION ROUTES
// ============================================

// Register new user
app.post('/api/auth/register', async (req, res) => {
    try {
        const { username, name, password, bio } = req.body;

        // Validation
        if (!username || !name || !password) {
            return res.status(400).json({ 
                error: 'Username, name, and password are required' 
            });
        }

        if (password.length < 6) {
            return res.status(400).json({ 
                error: 'Password must be at least 6 characters' 
            });
        }

        // Check if username already exists
        if (users.find(u => u.username.toLowerCase() === username.toLowerCase())) {
            return res.status(400).json({ 
                error: 'Username already exists' 
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create new user
        const newUser = {
            id: userIdCounter++,
            username: username.trim(),
            name: name.trim(),
            password: hashedPassword,
            bio: bio ? bio.trim() : '',
            createdAt: new Date()
        };

        users.push(newUser);

        // Generate JWT token
        const token = jwt.sign(
            { id: newUser.id, username: newUser.username },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        console.log(`✅ User registered: ${newUser.username}`);

        res.status(201).json({
            message: 'User registered successfully',
            token,
            user: {
                id: newUser.id,
                username: newUser.username,
                name: newUser.name,
                bio: newUser.bio
            }
        });
    } catch (error) {
        console.error('Register error:', error);
        res.status(500).json({ error: 'Server error during registration' });
    }
});

// Login user
app.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        // Validation
        if (!username || !password) {
            return res.status(400).json({ 
                error: 'Username and password are required' 
            });
        }

        // Find user (case-insensitive)
        const user = users.find(
            u => u.username.toLowerCase() === username.toLowerCase()
        );

        if (!user) {
            return res.status(401).json({ 
                error: 'Invalid username or password' 
            });
        }

        // Check password
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(401).json({ 
                error: 'Invalid username or password' 
            });
        }

        // Generate JWT token
        const token = jwt.sign(
            { id: user.id, username: user.username },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        console.log(`✅ User logged in: ${user.username}`);

        res.json({
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                username: user.username,
                name: user.name,
                bio: user.bio
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Server error during login' });
    }
});

// ============================================
// USER ROUTES
// ============================================

// Get user profile
app.get('/api/users/:username', authenticateToken, (req, res) => {
    try {
        const { username } = req.params;
        
        const user = users.find(
            u => u.username.toLowerCase() === username.toLowerCase()
        );

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Count followers and following
        const followers = follows.filter(f => f.followingId === user.id).length;
        const following = follows.filter(f => f.followerId === user.id).length;
        
        // Count posts
        const postCount = posts.filter(p => p.userId === user.id).length;

        // Check if current user follows this user
        const isFollowing = follows.some(
            f => f.followerId === req.user.id && f.followingId === user.id
        );

        res.json({
            id: user.id,
            username: user.username,
            name: user.name,
            bio: user.bio,
            followers,
            following,
            postCount,
            isFollowing
        });
    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// ============================================
// POST ROUTES
// ============================================

// Get all posts (feed)
app.get('/api/posts', authenticateToken, (req, res) => {
    try {
        const allPosts = posts.map(post => {
            const author = users.find(u => u.id === post.userId);
            if (!author) return null;

            const likeCount = likes.filter(l => l.postId === post.id).length;
            const isLiked = likes.some(
                l => l.postId === post.id && l.userId === req.user.id
            );
            
            const postComments = comments
                .filter(c => c.postId === post.id)
                .map(comment => {
                    const commentAuthor = users.find(u => u.id === comment.userId);
                    return {
                        id: comment.id,
                        content: comment.content,
                        author: {
                            username: commentAuthor.username,
                            name: commentAuthor.name
                        },
                        createdAt: comment.createdAt
                    };
                });

            return {
                id: post.id,
                content: post.content,
                author: {
                    id: author.id,
                    username: author.username,
                    name: author.name
                },
                likes: likeCount,
                isLiked,
                comments: postComments,
                createdAt: post.createdAt
            };
        }).filter(p => p !== null);

        // Sort by most recent
        allPosts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        res.json(allPosts);
    } catch (error) {
        console.error('Get posts error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get posts by user
app.get('/api/posts/user/:username', authenticateToken, (req, res) => {
    try {
        const { username } = req.params;
        const user = users.find(
            u => u.username.toLowerCase() === username.toLowerCase()
        );

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const userPosts = posts
            .filter(p => p.userId === user.id)
            .map(post => {
                const likeCount = likes.filter(l => l.postId === post.id).length;
                const isLiked = likes.some(
                    l => l.postId === post.id && l.userId === req.user.id
                );
                
                const postComments = comments
                    .filter(c => c.postId === post.id)
                    .map(comment => {
                        const commentAuthor = users.find(u => u.id === comment.userId);
                        return {
                            id: comment.id,
                            content: comment.content,
                            author: {
                                username: commentAuthor.username,
                                name: commentAuthor.name
                            },
                            createdAt: comment.createdAt
                        };
                    });

                return {
                    id: post.id,
                    content: post.content,
                    author: {
                        id: user.id,
                        username: user.username,
                        name: user.name
                    },
                    likes: likeCount,
                    isLiked,
                    comments: postComments,
                    createdAt: post.createdAt
                };
            });

        userPosts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        res.json(userPosts);
    } catch (error) {
        console.error('Get user posts error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Create new post
app.post('/api/posts', authenticateToken, (req, res) => {
    try {
        const { content } = req.body;

        if (!content || content.trim().length === 0) {
            return res.status(400).json({ error: 'Post content is required' });
        }

        if (content.length > 500) {
            return res.status(400).json({ 
                error: 'Post content must be less than 500 characters' 
            });
        }

        const newPost = {
            id: postIdCounter++,
            userId: req.user.id,
            content: content.trim(),
            createdAt: new Date()
        };

        posts.push(newPost);

        const author = users.find(u => u.id === req.user.id);

        console.log(`✅ Post created by ${author.username}`);

        res.status(201).json({
            id: newPost.id,
            content: newPost.content,
            author: {
                id: author.id,
                username: author.username,
                name: author.name
            },
            likes: 0,
            isLiked: false,
            comments: [],
            createdAt: newPost.createdAt
        });
    } catch (error) {
        console.error('Create post error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete post
app.delete('/api/posts/:id', authenticateToken, (req, res) => {
    try {
        const postId = parseInt(req.params.id);
        const postIndex = posts.findIndex(p => p.id === postId);

        if (postIndex === -1) {
            return res.status(404).json({ error: 'Post not found' });
        }

        if (posts[postIndex].userId !== req.user.id) {
            return res.status(403).json({ 
                error: 'Not authorized to delete this post' 
            });
        }

        // Delete associated likes and comments
        likes = likes.filter(l => l.postId !== postId);
        comments = comments.filter(c => c.postId !== postId);
        posts.splice(postIndex, 1);

        console.log(`✅ Post ${postId} deleted`);

        res.json({ message: 'Post deleted successfully' });
    } catch (error) {
        console.error('Delete post error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// ============================================
// LIKE ROUTES
// ============================================

// Like a post
app.post('/api/posts/:id/like', authenticateToken, (req, res) => {
    try {
        const postId = parseInt(req.params.id);
        const post = posts.find(p => p.id === postId);

        if (!post) {
            return res.status(404).json({ error: 'Post not found' });
        }

        const existingLike = likes.find(
            l => l.postId === postId && l.userId === req.user.id
        );

        if (existingLike) {
            return res.status(400).json({ error: 'Already liked this post' });
        }

        likes.push({
            postId,
            userId: req.user.id,
            createdAt: new Date()
        });

        console.log(`✅ Post ${postId} liked by user ${req.user.id}`);

        res.json({ message: 'Post liked successfully' });
    } catch (error) {
        console.error('Like post error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Unlike a post
app.delete('/api/posts/:id/like', authenticateToken, (req, res) => {
    try {
        const postId = parseInt(req.params.id);
        const likeIndex = likes.findIndex(
            l => l.postId === postId && l.userId === req.user.id
        );

        if (likeIndex === -1) {
            return res.status(400).json({ error: 'You have not liked this post' });
        }

        likes.splice(likeIndex, 1);

        console.log(`✅ Post ${postId} unliked by user ${req.user.id}`);

        res.json({ message: 'Post unliked successfully' });
    } catch (error) {
        console.error('Unlike post error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// ============================================
// COMMENT ROUTES
// ============================================

// Add comment to post
app.post('/api/posts/:id/comments', authenticateToken, (req, res) => {
    try {
        const postId = parseInt(req.params.id);
        const { content } = req.body;

        if (!content || content.trim().length === 0) {
            return res.status(400).json({ error: 'Comment content is required' });
        }

        if (content.length > 200) {
            return res.status(400).json({ 
                error: 'Comment must be less than 200 characters' 
            });
        }

        const post = posts.find(p => p.id === postId);
        if (!post) {
            return res.status(404).json({ error: 'Post not found' });
        }

        const newComment = {
            id: commentIdCounter++,
            postId,
            userId: req.user.id,
            content: content.trim(),
            createdAt: new Date()
        };

        comments.push(newComment);

        const author = users.find(u => u.id === req.user.id);

        console.log(`✅ Comment added to post ${postId} by ${author.username}`);

        res.status(201).json({
            id: newComment.id,
            content: newComment.content,
            author: {
                username: author.username,
                name: author.name
            },
            createdAt: newComment.createdAt
        });
    } catch (error) {
        console.error('Add comment error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// ============================================
// FOLLOW ROUTES
// ============================================

// Follow a user
app.post('/api/users/:username/follow', authenticateToken, (req, res) => {
    try {
        const { username } = req.params;
        const userToFollow = users.find(
            u => u.username.toLowerCase() === username.toLowerCase()
        );

        if (!userToFollow) {
            return res.status(404).json({ error: 'User not found' });
        }

        if (userToFollow.id === req.user.id) {
            return res.status(400).json({ error: 'Cannot follow yourself' });
        }

        const existingFollow = follows.find(
            f => f.followerId === req.user.id && f.followingId === userToFollow.id
        );

        if (existingFollow) {
            return res.status(400).json({ error: 'Already following this user' });
        }

        follows.push({
            followerId: req.user.id,
            followingId: userToFollow.id,
            createdAt: new Date()
        });

        console.log(`✅ User ${req.user.id} followed ${userToFollow.username}`);

        res.json({ message: 'Successfully followed user' });
    } catch (error) {
        console.error('Follow user error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Unfollow a user
app.delete('/api/users/:username/follow', authenticateToken, (req, res) => {
    try {
        const { username } = req.params;
        const userToUnfollow = users.find(
            u => u.username.toLowerCase() === username.toLowerCase()
        );

        if (!userToUnfollow) {
            return res.status(404).json({ error: 'User not found' });
        }

        const followIndex = follows.findIndex(
            f => f.followerId === req.user.id && f.followingId === userToUnfollow.id
        );

        if (followIndex === -1) {
            return res.status(400).json({ error: 'You are not following this user' });
        }

        follows.splice(followIndex, 1);

        console.log(`✅ User ${req.user.id} unfollowed ${userToUnfollow.username}`);

        res.json({ message: 'Successfully unfollowed user' });
    } catch (error) {
        console.error('Unfollow user error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// ============================================
// SERVER STATUS & ERROR HANDLING
// ============================================

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'OK',
        timestamp: new Date(),
        users: users.length,
        posts: posts.length
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

// ============================================
// START SERVER
// ============================================

app.listen(PORT, () => {
    console.log('');
    console.log('🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥');
    console.log('🔥                                      🔥');
    console.log('🔥   SocialHub API Server Running!     🔥');
    console.log('🔥                                      🔥');
    console.log('🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥');
    console.log('');
    console.log(`📡 Server URL: http://localhost:${PORT}`);
    console.log(`🔌 API Base: http://localhost:${PORT}/api`);
    console.log(`💚 Health Check: http://localhost:${PORT}/api/health`);
    console.log('');
    console.log('📚 Available Endpoints:');
    console.log('  Auth:    POST   /api/auth/register');
    console.log('  Auth:    POST   /api/auth/login');
    console.log('  Users:   GET    /api/users/:username');
    console.log('  Posts:   GET    /api/posts');
    console.log('  Posts:   GET    /api/posts/user/:username');
    console.log('  Posts:   POST   /api/posts');
    console.log('  Posts:   DELETE /api/posts/:id');
    console.log('  Likes:   POST   /api/posts/:id/like');
    console.log('  Likes:   DELETE /api/posts/:id/like');
    console.log('  Comment: POST   /api/posts/:id/comments');
    console.log('  Follow:  POST   /api/users/:username/follow');
    console.log('  Follow:  DELETE /api/users/:username/follow');
    console.log('');
    console.log('🎨 Theme: Orange & Black');
    console.log('🔐 Auth: JWT (7 day expiry)');
    console.log('💾 Storage: In-Memory (data clears on restart)');
    console.log('');
    console.log('Press Ctrl+C to stop the server');
    console.log('');
});