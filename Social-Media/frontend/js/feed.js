// js/feed.js - Feed Page Logic

document.addEventListener('DOMContentLoaded', () => {
    checkAuth();

    const currentUser = getCurrentUser();
    const createPostForm = document.getElementById('createPostForm');
    const feedPosts = document.getElementById('feedPosts');
    const logoutBtn = document.getElementById('logoutBtn');
    const navProfile = document.getElementById('navProfile');

    // Set profile link
    navProfile.addEventListener('click', (e) => {
        e.preventDefault();
        window.location.href = `profile.html?username=${currentUser.username}`;
    });

    // Logout
    logoutBtn.addEventListener('click', () => {
        authAPI.logout();
    });

    // Load feed
    loadFeed();

    // Create post
    createPostForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const content = document.getElementById('postContent').value.trim();

        try {
            await postAPI.createPost(content);
            document.getElementById('postContent').value = '';
            loadFeed();
        } catch (error) {
            alert(error.message);
        }
    });

    // Load and render feed
    async function loadFeed() {
        try {
            const posts = await postAPI.getFeed();
            renderPosts(posts);
        } catch (error) {
            console.error('Error loading feed:', error);
            feedPosts.innerHTML = '<p style="text-align: center; color: var(--text-gray);">Error loading posts</p>';
        }
    }

    // Render posts
    function renderPosts(posts) {
        if (posts.length === 0) {
            feedPosts.innerHTML = '<p style="text-align: center; color: var(--text-gray);">No posts yet. Create the first one!</p>';
            return;
        }

        feedPosts.innerHTML = posts.map(post => createPostCard(post)).join('');
    }

    // Create post card HTML
    function createPostCard(post) {
        const isOwnPost = post.author.username === currentUser.username;
        const deleteBtn = isOwnPost ? `<button class="action-btn delete-btn" onclick="deletePost(${post.id})">🗑️ Delete</button>` : '';

        return `
            <div class="post-card" id="post-${post.id}">
                <div class="post-header">
                    <div class="avatar">${post.author.name.charAt(0).toUpperCase()}</div>
                    <div class="post-author">
                        <h4 onclick="goToProfile('${post.author.username}')">${post.author.name}</h4>
                        <div class="post-time">${formatTimeAgo(post.createdAt)}</div>
                    </div>
                    ${deleteBtn}
                </div>
                <div class="post-content">${escapeHtml(post.content)}</div>
                <div class="post-actions">
                    <button class="action-btn ${post.isLiked ? 'active' : ''}" onclick="toggleLike(${post.id})">
                        ❤️ ${post.likes} ${post.likes === 1 ? 'Like' : 'Likes'}
                    </button>
                    <button class="action-btn" onclick="toggleComments(${post.id})">
                        💬 ${post.comments.length} ${post.comments.length === 1 ? 'Comment' : 'Comments'}
                    </button>
                </div>
                <div id="comments-${post.id}" class="comments-section hidden">
                    ${renderComments(post.comments)}
                    <form class="comment-input" onsubmit="addComment(event, ${post.id})">
                        <input type="text" placeholder="Write a comment..." required>
                        <button type="submit">Post</button>
                    </form>
                </div>
            </div>
        `;
    }

    // Render comments
    function renderComments(comments) {
        if (comments.length === 0) return '';
        
        return comments.map(comment => `
            <div class="comment">
                <div class="comment-author">${escapeHtml(comment.author.name)}</div>
                <div class="comment-content">${escapeHtml(comment.content)}</div>
            </div>
        `).join('');
    }

    // Toggle like
    window.toggleLike = async (postId) => {
        try {
            const post = (await postAPI.getFeed()).find(p => p.id === postId);
            
            if (post.isLiked) {
                await postAPI.unlikePost(postId);
            } else {
                await postAPI.likePost(postId);
            }
            
            loadFeed();
        } catch (error) {
            console.error('Error toggling like:', error);
        }
    };

    // Toggle comments visibility
    window.toggleComments = (postId) => {
        const commentsSection = document.getElementById(`comments-${postId}`);
        commentsSection.classList.toggle('hidden');
    };

    // Add comment
    window.addComment = async (event, postId) => {
        event.preventDefault();
        const input = event.target.querySelector('input');
        const content = input.value.trim();

        if (!content) return;

        try {
            await postAPI.addComment(postId, content);
            input.value = '';
            loadFeed();
            // Re-open comments section
            setTimeout(() => {
                document.getElementById(`comments-${postId}`).classList.remove('hidden');
            }, 100);
        } catch (error) {
            console.error('Error adding comment:', error);
        }
    };

    // Delete post
    window.deletePost = async (postId) => {
        if (!confirm('Are you sure you want to delete this post?')) return;

        try {
            await postAPI.deletePost(postId);
            loadFeed();
        } catch (error) {
            console.error('Error deleting post:', error);
        }
    };

    // Go to profile
    window.goToProfile = (username) => {
        window.location.href = `profile.html?username=${username}`;
    };

    // Escape HTML to prevent XSS
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
});