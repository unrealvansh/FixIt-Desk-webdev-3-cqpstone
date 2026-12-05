const router = require('express').Router();
const ctrl = require('../controllers/noticeController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.route('/').get(ctrl.list).post(authorize('admin'), ctrl.create);
router.delete('/:id', authorize('admin'), ctrl.remove);

module.exports = router;
