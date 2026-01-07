// In-memory storage (replace with database in production)
let users = [];
let orders = [];

const getUsers = () => users;

const addUser = (user) => {
  users.push(user);
  return user;
};

const findUserByEmail = (email) => {
  return users.find(user => user.email === email);
};

const findUserById = (id) => {
  return users.find(user => user.id === id);
};

const addOrder = (order) => {
  orders.push(order);
  return order;
};

const getUserOrders = (userId) => {
  return orders.filter(order => order.userId === userId);
};

module.exports = {
  getUsers,
  addUser,
  findUserByEmail,
  findUserById,
  addOrder,
  getUserOrders
};