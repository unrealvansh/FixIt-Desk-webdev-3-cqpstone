const router = require('express').Router();
const ctrl = require('../controllers/planController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));

router.route('/').get(ctrl.list).post(ctrl.create);
router.route('/:id').put(ctrl.update).delete(ctrl.remove);
router.post('/:id/run', ctrl.runNow);

module.exports = router;
