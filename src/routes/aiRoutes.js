const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const ctrl = require('../controllers/aiController');
const { protect, authorize } = require('../middleware/auth');

// AI calls cost money: cap them per IP.
const aiLimiter = rateLimit({ windowMs: 60 * 1000, limit: 15, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many AI requests, slow down' },
  skip: () => process.env.NODE_ENV === 'test' });

router.use(protect, aiLimiter);
router.post('/triage', authorize('resident', 'admin'), ctrl.triage);
router.post('/ask', ctrl.ask);

module.exports = router;
