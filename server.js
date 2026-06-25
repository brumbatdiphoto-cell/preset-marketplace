require('dotenv').config();
const express = require('express');
const path = require('path');
const session = require('express-session');
const db = require('./db'); // eslint-disable-line no-unused-vars -- initializes the database on require

const authRoutes = require('./routes/auth');
const presetRoutes = require('./routes/presets');
const checkoutRoutes = require('./routes/checkout');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/previews', express.static(path.join(__dirname, 'uploads', 'previews')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 24 * 7 } // 7 days
}));

// Make the logged-in user available to every route and every view
app.use((req, res, next) => {
  if (req.session.userId) {
    req.user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(req.session.userId);
    res.locals.user = req.user;
  } else {
    res.locals.user = null;
  }
  next();
});

app.use('/', authRoutes);
app.use('/', presetRoutes);
app.use('/', checkoutRoutes);

app.use((req, res) => {
  res.status(404).render('404', { title: 'Not found' });
});

// Basic error handler (e.g. multer upload errors)
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send(err.message || 'Something went wrong.');
});

app.listen(PORT, () => {
  console.log(`Presetly is running at http://localhost:${PORT}`);
});
