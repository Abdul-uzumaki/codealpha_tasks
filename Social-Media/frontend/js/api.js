// js/api.js - Backend API Communication

const API_URL = 'http://localhost:3000/api';

// Get token from localStorage
const getToken = () => localStorage.getItem('token');

// Set token in localStorage
const setToken = (token) => localStorage.setItem('token', token);

// Remove token from localStorage
const removeToken = () => localStorage.removeItem('token');

// Get current user from localStorage
const getCurrentUser = () => {
    const user = localStorage.getItem('currentUser');
    return user ? JSON.parse(user) : null;
};

// Set current user in localStorage
const setCurrentUser = (user) => localStorage.setItem('currentUser', JSON.stringify(user));

// Remove current user from localStorage
const removeCurrentUser = () => localStorage.removeItem('currentUser');

// API request helper
const apiRequest = async (endpoint, options = {}) => {
    const token = getToken();
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers,
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    try {
        const response = await fetch(`${API_URL}${endpoint}`, {
            ...options,
            headers,
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Something went wrong');
        }

        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
};

// Auth API
const authAPI = {
    login: async (username, password) => {
        const data = await apiRequest('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ username, password }),
        });
        setToken(data.token);
        setCurrentUser(data.user);
        return data;
    },

    register: async (username, name, password, bio) => {
        const data = await apiRequest('/auth/register', {
            method: 'POST',
            body: JSON.stringify({ username, name, password, bio }),
        });
        setToken(data.token);
        setCurrentUser(data.user);
        return data;
    },

    logout: () => {
        removeToken();
        removeCurrentUser();
        window.location.href = 'index.html';
    },
};

// User API
const userAPI = {
    getProfile: async (username) => {
        return await apiRequest(`/users/${username}`);
    },
};

// Post API
const postAPI = {
    getFeed: async () => {
        return await apiRequest('/posts');
    },

    getUserPosts: async (username) => {
        return await apiRequest(`/posts/user/${username}`);
    },

    createPost: async (content) => {
        return await apiRequest('/posts', {
            method: 'POST',
            body: JSON.stringify({ content }),
        });
    },

    deletePost: async (postId) => {
        return await apiRequest(`/posts/${postId}`, {
            method: 'DELETE',
        });
    },

    likePost: async (postId) => {
        return await apiRequest(`/posts/${postId}/like`, {
            method: 'POST',
        });
    },

    unlikePost: async (postId) => {
        return await apiRequest(`/posts/${postId}/like`, {
            method: 'DELETE',
        });
    },

    addComment: async (postId, content) => {
        return await apiRequest(`/posts/${postId}/comments`, {
            method: 'POST',
            body: JSON.stringify({ content }),
        });
    },
};

// Follow API
const followAPI = {
    follow: async (username) => {
        return await apiRequest(`/users/${username}/follow`, {
            method: 'POST',
        });
    },

    unfollow: async (username) => {
        return await apiRequest(`/users/${username}/follow`, {
            method: 'DELETE',
        });
    },
};

// Check authentication
const checkAuth = () => {
    const token = getToken();
    if (!token) {
        window.location.href = 'index.html';
    }
};

// Format time ago
const formatTimeAgo = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000);

    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
    return date.toLocaleDateString();
};