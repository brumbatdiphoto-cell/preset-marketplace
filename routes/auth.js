const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');

const router = express.Router();

router.get('/register', (req, res) => {
  res.render('register', { title: 'Create account', error: null });
});

router.post('/register', (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.render('register', { title: 'Create account', error: 'All fields are required.' });
  }
  if (password.length < 8) {
    return res.render('register', { title: 'Create account', error: 'Password must be at least 8 characters.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase());
  if (existing) {
    return res.render('register', { title: 'Create account', error: 'An account with that email already exists.' });
  }

  const password_hash = bcrypt.hashSync(password, 10);
  const result = db.prepare(
    'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)'
  ).run(name, email.toLowerCase(), password_hash);

  req.session.userId = result.lastInsertRowid;
  res.redirect('/dashboard');
});

router.get('/login', (req, res) => {
  res.render('login', { title: 'Log in', error: null, next: req.query.next || '/' });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body;
  const next = req.body.next || '/';

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get((email || '').toLowerCase());
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.render('login', { title: 'Log in', error: 'Incorrect email or password.', next });
  }

  req.session.userId = user.id;
  res.redirect(next);
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

module.exports = router;
