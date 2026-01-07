// js/profile.js - Profile Page Logic

document.addEventListener('DOMContentLoaded', () => {
    checkAuth();

    const currentUser = getCurrentUser();
    const urlParams = new URLSearchParams(window.location.search);
    const username = urlParams.get('username') || currentUser.username;

    const logoutBtn = document.getElementById('logoutBtn');
    const navProfile = document.getElementById('navProfile');
    const profilePosts = document.getElementById('profilePosts');
    const followBtn = document.getElementById('followBtn');

    // Set profile link
    navProfile.addEventListener('click', (e) => {
        e.preventDefault();
        window.location.href = `profile.html?username=${currentUser.username}`;
    });

    // Logout
    logoutBtn.addEventListener('click', () => {
        authAPI.logout();
    });

    // Load profile
    loadProfile();

    // Load profile data
    async function loadProfile() {
        try {
            const profile = await userAPI.getProfile(username);
            const posts = await postAPI.getUserPosts(username);
            
            renderProfile(profile);
            renderPosts(posts, profile);
        } catch (error) {
            console.error('Error loading profile:', error);
            alert('Error loading profile');
        }
    }

    // Render profile header
    function renderProfile(profile) {
        document.getElementById('profileAvatar').textContent = profile.name.charAt(0).toUpperCase();
        document.getElementById('profileName').textContent = profile.name;
        document.getElementById('profileUsername').textContent = `@${profile.username}`;
        document.getElementById('profileBio').textContent = profile.bio || 'No bio yet';
        document.getElementById('postCount').textContent = profile.postCount;
        document.getElementById('followerCount').textContent = profile.followers;
        document.getElementById('followingCount').textContent = profile.following;

        // Show/hide follow button
        if (profile.username === currentUser.username) {
            followBtn.classList.add('hidden');
        } else {
            followBtn.classList.remove('hidden');
            followBtn.textContent = profile.isFollowing ? 'Unfollow' : 'Follow';
            followBtn.className = profile.isFollowing ? 'follow-btn following' : 'follow-btn';
            followBtn.onclick = () => toggleFollow(profile.username, profile.isFollowing);
        }
    }

    // Render posts
    function renderPosts(posts, profile) {
        if (posts.length === 0) {
            profilePosts.innerHTML = '<p style="text-align: center; color: var(--text-gray); padding: 2rem;">No posts yet</p>';
            return;
        }

        profilePosts.innerHTML = posts.map(post => createPostCard(post, profile)).join('');
    }

    // Create post card HTML
    function createPostCard(post, profile) {
        const isOwnPost = post.author.username === currentUser.username;
        const deleteBtn = isOwnPost ? `<button class="action-btn delete-btn" onclick="deletePost(${post.id})">🗑️ Delete</button>` : '';

        return `
            <div class="post-card" id="post-${post.id}">
                <div class="post-header">
                    <div class="avatar">${post.author.name.charAt(0).toUpperCase()}</div>
                    <div class="post-author">
                        <h4>${post.author.name}</h4>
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

    // Toggle follow
    window.toggleFollow = async (username, isFollowing) => {
        try {
            if (isFollowing) {
                await followAPI.unfollow(username);
            } else {
                await followAPI.follow(username);
            }
            loadProfile();
        } catch (error) {
            console.error('Error toggling follow:', error);
        }
    };

    // Toggle like
    window.toggleLike = async (postId) => {
        try {
            const posts = await postAPI.getUserPosts(username);
            const post = posts.find(p => p.id === postId);
            
            if (post.isLiked) {
                await postAPI.unlikePost(postId);
            } else {
                await postAPI.likePost(postId);
            }
            
            loadProfile();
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
            loadProfile();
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
            loadProfile();
        } catch (error) {
            console.error('Error deleting post:', error);
        }
    };

    // Escape HTML to prevent XSS
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
});