const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const previewDir = path.join(__dirname, '..', 'uploads', 'previews');
const fileDir = path.join(__dirname, '..', 'uploads', 'files');
[previewDir, fileDir].forEach(dir => fs.mkdirSync(dir, { recursive: true }));

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, file.fieldname === 'preview' ? previewDir : fileDir);
  },
  filename: (req, file, cb) => {
    const safe = Date.now() + '-' + file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    cb(null, safe);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB
  fileFilter: (req, file, cb) => {
    if (file.fieldname === 'preview') {
      if (!file.mimetype.startsWith('image/')) return cb(new Error('Preview must be an image.'));
    } else if (file.fieldname === 'presetFile') {
      const allowed = ['.xmp', '.lrtemplate', '.dng', '.zip'];
      const ext = path.extname(file.originalname).toLowerCase();
      if (!allowed.includes(ext)) return cb(new Error('Preset file must be .xmp, .lrtemplate, .dng, or .zip'));
    }
    cb(null, true);
  }
});

const CATEGORIES = ['Portrait', 'Landscape', 'Moody', 'Film', 'Black & White', 'Bright & Airy', 'Travel'];

router.get('/', (req, res) => {
  const category = req.query.category;
  let presets;
  if (category && CATEGORIES.includes(category)) {
    presets = db.prepare(`
      SELECT presets.*, users.name AS seller_name
      FROM presets JOIN users ON users.id = presets.seller_id
      WHERE category = ? ORDER BY presets.created_at DESC
    `).all(category);
  } else {
    presets = db.prepare(`
      SELECT presets.*, users.name AS seller_name
      FROM presets JOIN users ON users.id = presets.seller_id
      ORDER BY presets.created_at DESC
    `).all();
  }
  res.render('index', { title: 'Browse presets', presets, categories: CATEGORIES, activeCategory: category || null });
});

router.get('/presets/:id', (req, res) => {
  const preset = db.prepare(`
    SELECT presets.*, users.name AS seller_name
    FROM presets JOIN users ON users.id = presets.seller_id
    WHERE presets.id = ?
  `).get(req.params.id);

  if (!preset) return res.status(404).render('404', { title: 'Not found' });

  let owned = false;
  if (req.session.userId) {
    const purchase = db.prepare('SELECT id FROM purchases WHERE buyer_id = ? AND preset_id = ?')
      .get(req.session.userId, preset.id);
    owned = !!purchase || preset.seller_id === req.session.userId;
  }

  res.render('preset', { title: preset.title, preset, owned });
});

router.get('/dashboard', requireAuth, (req, res) => {
  const myPresets = db.prepare('SELECT * FROM presets WHERE seller_id = ? ORDER BY created_at DESC')
    .all(req.session.userId);
  res.render('dashboard', { title: 'Your dashboard', myPresets, categories: CATEGORIES, error: req.query.error || null });
});

router.post('/presets', requireAuth, upload.fields([{ name: 'preview', maxCount: 1 }, { name: 'presetFile', maxCount: 1 }]), (req, res) => {
  const { title, description, category, price } = req.body;
  const previewFile = req.files?.preview?.[0];
  const presetFile = req.files?.presetFile?.[0];

  if (!title || !price || !presetFile) {
    return res.redirect('/dashboard?error=' + encodeURIComponent('Title, price, and preset file are required.'));
  }

  const priceCents = Math.round(parseFloat(price) * 100);
  if (isNaN(priceCents) || priceCents <= 0) {
    return res.redirect('/dashboard?error=' + encodeURIComponent('Enter a valid price.'));
  }

  db.prepare(`
    INSERT INTO presets (seller_id, title, description, category, price_cents, preview_image, file_path, file_name)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.session.userId,
    title,
    description || '',
    category || 'Portrait',
    priceCents,
    previewFile ? previewFile.filename : null,
    presetFile.path,
    presetFile.originalname
  );

  res.redirect('/dashboard');
});

router.get('/purchases', requireAuth, (req, res) => {
  const purchases = db.prepare(`
    SELECT purchases.*, presets.title, presets.preview_image, presets.id AS preset_id
    FROM purchases JOIN presets ON presets.id = purchases.preset_id
    WHERE purchases.buyer_id = ?
    ORDER BY purchases.created_at DESC
  `).all(req.session.userId);
  res.render('purchases', { title: 'Your purchases', purchases });
});

router.get('/download/:purchaseId', requireAuth, (req, res) => {
  const purchase = db.prepare(`
    SELECT purchases.*, presets.file_path, presets.file_name
    FROM purchases JOIN presets ON presets.id = purchases.preset_id
    WHERE purchases.id = ? AND purchases.buyer_id = ?
  `).get(req.params.purchaseId, req.session.userId);

  if (!purchase) return res.status(403).send('Not authorized to download this file.');

  res.download(purchase.file_path, purchase.file_name);
});

module.exports = router;
