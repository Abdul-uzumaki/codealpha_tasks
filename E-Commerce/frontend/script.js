const API_URL = 'http://localhost:3000/api';

// Store all products globally for search
let allProducts = [];

// Get user from storage
const getUser = () => {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
};

// Get token from storage
const getToken = () => {
    return localStorage.getItem('token');
};

// Update navigation
const updateNav = () => {
    const user = getUser();
    const userInfo = document.getElementById('user-info');
    
    if (userInfo) {
        if (user) {
            userInfo.innerHTML = `
                <span>Hello, ${user.name}!</span>
                <a href="#" onclick="logout()">Logout</a>
            `;
        } else {
            userInfo.innerHTML = `
                <a href="login.html">Login</a>
                <a href="register.html">Register</a>
            `;
        }
    }
    
    updateCartCount();
};

// Update cart count
const updateCartCount = () => {
    const cart = getCart();
    const cartCount = document.getElementById('cart-count');
    if (cartCount) {
        cartCount.textContent = cart.reduce((sum, item) => sum + item.quantity, 0);
    }
};

// Get cart from storage
const getCart = () => {
    const cart = localStorage.getItem('cart');
    return cart ? JSON.parse(cart) : [];
};

// Save cart to storage
const saveCart = (cart) => {
    localStorage.setItem('cart', JSON.stringify(cart));
    updateCartCount();
};

// Add to cart
const addToCart = (product, quantity = 1) => {
    const user = getUser();
    
    if (!user) {
        alert('Please login to add items to cart');
        window.location.href = 'login.html';
        return;
    }
    
    const cart = getCart();
    const existingItem = cart.find(item => item.id === product.id);
    
    if (existingItem) {
        existingItem.quantity += quantity;
    } else {
        cart.push({ ...product, quantity });
    }
    
    saveCart(cart);
    alert('Product added to cart!');
};

// Remove from cart
const removeFromCart = (productId) => {
    let cart = getCart();
    cart = cart.filter(item => item.id !== productId);
    saveCart(cart);
    if (window.location.pathname.includes('cart.html')) {
        loadCart();
    }
};

// Update quantity
const updateQuantity = (productId, change) => {
    const cart = getCart();
    const item = cart.find(item => item.id === productId);
    
    if (item) {
        item.quantity += change;
        if (item.quantity <= 0) {
            removeFromCart(productId);
        } else {
            saveCart(cart);
            loadCart();
        }
    }
};

// Logout
const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = 'index.html';
};

// Load products
const loadProducts = async () => {
    try {
        const response = await fetch(`${API_URL}/products`);
        const products = await response.json();
        
        const grid = document.getElementById('products-grid');
        grid.innerHTML = products.map(product => `
            <div class="product-card">
                <div onclick="window.location.href='product.html?id=${product.id}'" style="cursor: pointer;">
                    <img src="${product.image}" alt="${product.name}">
                    <div class="product-info">
                        <h3>${product.name}</h3>
                        <p>${product.description}</p>
                        <div class="price">${product.price.toFixed(2)}</div>
                    </div>
                </div>
                <div style="padding: 0 1.5rem 1.5rem;">
                    <button class="btn btn-primary" onclick="addToCartFromList(${product.id}, event)">Add to Cart</button>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading products:', error);
    }
    
    updateNav();
};

// Load product detail
const loadProductDetail = async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const productId = urlParams.get('id');
    
    if (!productId) {
        window.location.href = 'index.html';
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/products/${productId}`);
        const product = await response.json();
        
        const detail = document.getElementById('product-detail');
        let quantity = 1;
        
        detail.innerHTML = `
            <div class="product-detail-content">
                <div>
                    <img src="${product.image}" alt="${product.name}">
                </div>
                <div class="product-detail-info">
                    <h2>${product.name}</h2>
                    <p>${product.description}</p>
                    <div class="price">$${product.price.toFixed(2)}</div>
                    <div class="quantity-selector">
                        <button onclick="changeQuantity(-1)">-</button>
                        <span id="quantity">1</span>
                        <button onclick="changeQuantity(1)">+</button>
                    </div>
                    <button class="btn btn-primary" onclick="addProductToCart()">Add to Cart</button>
                </div>
            </div>
        `;
        
        window.currentProduct = product;
        window.currentQuantity = quantity;
    } catch (error) {
        console.error('Error loading product:', error);
    }
    
    updateNav();
};

// Change quantity on product page
const changeQuantity = (change) => {
    window.currentQuantity = Math.max(1, window.currentQuantity + change);
    document.getElementById('quantity').textContent = window.currentQuantity;
};

// Add product to cart from detail page
const addProductToCart = () => {
    addToCart(window.currentProduct, window.currentQuantity);
};

// Add to cart from product list
const addToCartFromList = async (productId, event) => {
    event.stopPropagation();
    
    const user = getUser();
    
    if (!user) {
        alert('Please login to add items to cart');
        window.location.href = 'login.html';
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/products/${productId}`);
        const product = await response.json();
        addToCart(product, 1);
    } catch (error) {
        console.error('Error adding to cart:', error);
        alert('Failed to add product to cart');
    }
};

// Load cart
const loadCart = () => {
    const cart = getCart();
    const cartItems = document.getElementById('cart-items');
    const cartSummary = document.getElementById('cart-summary');
    
    if (cart.length === 0) {
        cartItems.innerHTML = `
            <div class="empty-cart">
                <p>Your cart is empty</p>
                <a href="index.html" class="btn btn-primary">Continue Shopping</a>
            </div>
        `;
        cartSummary.innerHTML = '';
        updateNav();
        return;
    }
    
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    
    cartItems.innerHTML = cart.map(item => `
        <div class="cart-item">
            <img src="${item.image}" alt="${item.name}">
            <div class="cart-item-info">
                <h3>${item.name}</h3>
                <p>Price: $${item.price.toFixed(2)}</p>
            </div>
            <div class="cart-item-actions">
                <button class="btn" onclick="updateQuantity(${item.id}, -1)">-</button>
                <span>${item.quantity}</span>
                <button class="btn" onclick="updateQuantity(${item.id}, 1)">+</button>
                <button class="btn btn-danger" onclick="removeFromCart(${item.id})">Remove</button>
            </div>
        </div>
    `).join('');
    
    const user = getUser();
    
    cartSummary.innerHTML = `
        <h3>Order Summary</h3>
        <div class="summary-row">
            <span>Subtotal:</span>
            <span>$${total.toFixed(2)}</span>
        </div>
        <div class="summary-row total">
            <span>Total:</span>
            <span>$${total.toFixed(2)}</span>
        </div>
        ${user ? `
            <button class="btn btn-primary" onclick="placeOrder()">Place Order</button>
        ` : `
            <p style="text-align: center; margin: 1rem 0;">Please login to place order</p>
            <a href="login.html" class="btn btn-primary" style="display: block; text-align: center; text-decoration: none;">Login</a>
        `}
    `;
    
    updateNav();
};

// Place order
const placeOrder = async () => {
    const token = getToken();
    const cart = getCart();
    
    if (!token) {
        alert('Please login to place order');
        window.location.href = 'login.html';
        return;
    }
    
    if (cart.length === 0) {
        alert('Your cart is empty');
        return;
    }
    
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    
    try {
        const response = await fetch(`${API_URL}/orders`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                items: cart,
                total
            })
        });
        
        if (!response.ok) {
            throw new Error('Failed to place order');
        }
        
        const data = await response.json();
        alert('Order placed successfully!');
        localStorage.removeItem('cart');
        window.location.href = 'index.html';
    } catch (error) {
        console.error('Error placing order:', error);
        alert('Failed to place order. Please try again.');
    }
};

// Handle login
const handleLogin = () => {
    const form = document.getElementById('login-form');
    const errorMessage = document.getElementById('error-message');
    
    if (!form) return;
    
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        errorMessage.textContent = '';
        
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        
        try {
            const response = await fetch(`${API_URL}/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email, password })
            });
            
            const data = await response.json();
            
            if (!response.ok) {
                errorMessage.textContent = data.error || 'Login failed';
                return;
            }
            
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            window.location.href = 'index.html';
        } catch (error) {
            console.error('Error logging in:', error);
            errorMessage.textContent = 'Login failed. Please try again.';
        }
    });
};

// Handle register
const handleRegister = () => {
    const form = document.getElementById('register-form');
    const errorMessage = document.getElementById('error-message');
    
    if (!form) return;
    
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        errorMessage.textContent = '';
        
        const name = document.getElementById('name').value;
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        
        try {
            const response = await fetch(`${API_URL}/register`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ name, email, password })
            });
            
            const data = await response.json();
            
            if (!response.ok) {
                errorMessage.textContent = data.error || 'Registration failed';
                return;
            }
            
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            window.location.href = 'index.html';
        } catch (error) {
            console.error('Error registering:', error);
            errorMessage.textContent = 'Registration failed. Please try again.';
        }
    });
};

// Initialize
updateNav();