// server.js
// Run: npm init -y
// npm i express body-parser cors uuid
// node server.js

const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// ----- In-memory data stores -----
// Books: isbn is string key. Each book: { isbn, title, author, reviews: { username: reviewText } }
const books = {
  "9780140449136": {
    isbn: "9780140449136",
    title: "The Odyssey",
    author: "Homer",
    reviews: {
      "ram": "Classic epic!"
    }
  },
  "9780261103573": {
    isbn: "9780261103573",
    title: "The Lord of the Rings",
    author: "J.R.R. Tolkien",
    reviews: {}
  },
  "9780439139601": {
    isbn: "9780439139601",
    title: "Harry Potter and the Goblet of Fire",
    author: "J.K. Rowling",
    reviews: {}
  },
  "9780307277671": {
    isbn: "9780307277671",
    title: "The Road",
    author: "Cormac McCarthy",
    reviews: {}
  }
};

// Users: username -> { username, password, token }
const users = {};

// Token -> username map for quick auth
const tokens = {};

// ----- Helper functions -----
function generateToken() {
  return uuidv4();
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'] || '';
  const match = authHeader.match(/^Bearer (.+)$/);
  if (!match) {
    return res.status(401).json({ message: 'Missing or invalid Authorization header' });
  }
  const token = match[1];
  const username = tokens[token];
  if (!username) return res.status(401).json({ message: 'Invalid or expired token' });

  req.user = users[username];
  next();
}

// ----- Public endpoints -----

// Task 1: Get the book list available in the shop.
app.get('/books', (req, res) => {
  // Return an array of books (without exposing internal objects reference)
  const list = Object.values(books).map(b => ({
    isbn: b.isbn,
    title: b.title,
    author: b.author,
    reviewCount: Object.keys(b.reviews || {}).length
  }));
  res.json(list);
});

// Task 2: Get the books based on ISBN.
app.get('/books/isbn/:isbn', (req, res) => {
  const isbn = req.params.isbn;
  const b = books[isbn];
  if (!b) return res.status(404).json({ message: 'Book not found' });
  res.json(b);
});

// Task 3: Get all books by Author.
app.get('/books/author/:author', (req, res) => {
  const authorParam = req.params.author.toLowerCase();
  const found = Object.values(books).filter(b => b.author.toLowerCase().includes(authorParam));
  res.json(found);
});

// Task 4: Get all books based on Title
app.get('/books/title/:title', (req, res) => {
  const titleParam = req.params.title.toLowerCase();
  const found = Object.values(books).filter(b => b.title.toLowerCase().includes(titleParam));
  res.json(found);
});

// Task 5: Get book Review (all reviews for a book)
app.get('/books/:isbn/reviews', (req, res) => {
  const isbn = req.params.isbn;
  const b = books[isbn];
  if (!b) return res.status(404).json({ message: 'Book not found' });
  res.json({ isbn: b.isbn, reviews: b.reviews || {} });
});

// ----- Auth endpoints -----
// Task 6: Register New user
app.post('/register', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ message: 'username and password required' });
  if (users[username]) return res.status(409).json({ message: 'User already exists' });

  users[username] = { username, password, token: null };
  res.status(201).json({ message: 'User registered successfully', username });
});

// Task 7: Login as a Registered user
app.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  const user = users[username];
  if (!user || user.password !== password) return res.status(401).json({ message: 'Invalid credentials' });

  // Generate token and map
  const token = generateToken();
  user.token = token;
  tokens[token] = username;
  res.json({ message: 'Login successful', token });
});

// ----- Registered users: review operations -----
// Task 8: Add/Modify a book review (only for logged in user)
// PUT /auth/review/:isbn  body { review: "text" }
app.put('/auth/review/:isbn', authMiddleware, (req, res) => {
  const isbn = req.params.isbn;
  const reviewText = req.body && req.body.review;
  if (!reviewText) return res.status(400).json({ message: 'review text required in body' });

  const b = books[isbn];
  if (!b) return res.status(404).json({ message: 'Book not found' });

  b.reviews = b.reviews || {};
  b.reviews[req.user.username] = reviewText; // add or modify
  res.json({ message: 'Review added/updated', isbn, reviews: b.reviews });
});

// Task 9: Delete book review added by that particular user
// DELETE /auth/review/:isbn
app.delete('/auth/review/:isbn', authMiddleware, (req, res) => {
  const isbn = req.params.isbn;
  const b = books[isbn];
  if (!b) return res.status(404).json({ message: 'Book not found' });

  b.reviews = b.reviews || {};
  if (!b.reviews[req.user.username]) return res.status(404).json({ message: 'No review by this user' });

  delete b.reviews[req.user.username];
  res.json({ message: 'Review deleted', isbn, reviews: b.reviews });
});

// Simple logout (invalidate token) - optional
app.post('/logout', authMiddleware, (req, res) => {
  const token = req.user.token;
  if (token) delete tokens[token];
  req.user.token = null;
  res.json({ message: 'Logged out' });
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Books API server running on http://localhost:${PORT}`);
  console.log(`Sample endpoints:
  GET /books
  GET /books/isbn/:isbn
  GET /books/author/:author
  GET /books/title/:title
  GET /books/:isbn/reviews
  POST /register  {username,password}
  POST /login     {username,password} -> returns token
  PUT /auth/review/:isbn  (Auth) {review}
  DELETE /auth/review/:isbn (Auth)
  `);
});
