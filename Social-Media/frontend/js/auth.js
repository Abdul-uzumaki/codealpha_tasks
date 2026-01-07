// js/auth.js - Authentication Logic

document.addEventListener('DOMContentLoaded', () => {
    // Check if already logged in
    if (getToken()) {
        window.location.href = 'home.html';
        return;
    }

    const loginForm = document.getElementById('loginFormElement');
    const signupForm = document.getElementById('signupFormElement');
    const showSignupLink = document.getElementById('showSignupLink');
    const showLoginLink = document.getElementById('showLoginLink');
    const loginError = document.getElementById('loginError');
    const signupError = document.getElementById('signupError');

    // Toggle between login and signup
    showSignupLink.addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('loginForm').classList.add('hidden');
        document.getElementById('signupForm').classList.remove('hidden');
        loginError.classList.remove('show');
    });

    showLoginLink.addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('signupForm').classList.add('hidden');
        document.getElementById('loginForm').classList.remove('hidden');
        signupError.classList.remove('show');
    });

    // Handle login
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        loginError.classList.remove('show');

        const username = document.getElementById('loginUsername').value.trim();
        const password = document.getElementById('loginPassword').value;

        try {
            await authAPI.login(username, password);
            window.location.href = 'home.html';
        } catch (error) {
            loginError.textContent = error.message;
            loginError.classList.add('show');
        }
    });

    // Handle signup
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        signupError.classList.remove('show');

        const name = document.getElementById('signupName').value.trim();
        const username = document.getElementById('signupUsername').value.trim();
        const password = document.getElementById('signupPassword').value;
        const bio = document.getElementById('signupBio').value.trim();

        try {
            await authAPI.register(username, name, password, bio);
            window.location.href = 'home.html';
        } catch (error) {
            signupError.textContent = error.message;
            signupError.classList.add('show');
        }
    });
});