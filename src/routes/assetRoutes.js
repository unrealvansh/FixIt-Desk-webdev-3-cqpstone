const router = require('express').Router();
const ctrl = require('../controllers/assetController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin', 'technician'));

router.route('/').get(ctrl.list).post(authorize('admin'), ctrl.create);
router.route('/:id').get(ctrl.get).put(authorize('admin'), ctrl.update).delete(authorize('admin'), ctrl.remove);

module.exports = router;
