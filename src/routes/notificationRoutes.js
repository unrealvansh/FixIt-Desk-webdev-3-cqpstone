const router = require('express').Router();
const ctrl = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/', ctrl.list);
router.patch('/read-all', ctrl.readAll);

module.exports = router;
