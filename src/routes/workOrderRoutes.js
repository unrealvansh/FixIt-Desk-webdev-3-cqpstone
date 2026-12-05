const router = require('express').Router();
const ctrl = require('../controllers/workOrderController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.route('/').get(ctrl.list).post(authorize('resident', 'admin'), ctrl.create);
router.get('/:id', ctrl.get);
router.post('/:id/comments', ctrl.comment);
router.post('/:id/affected', authorize('resident'), ctrl.affected);
router.patch('/:id/assign', authorize('admin'), ctrl.assign);
router.patch('/:id/auto-assign', authorize('admin'), ctrl.autoAssign);
router.patch('/:id/status', authorize('technician'), ctrl.updateStatus);
router.patch('/:id/cancel', authorize('resident', 'admin'), ctrl.cancel);
router.post('/:id/feedback', authorize('resident'), ctrl.feedback);

module.exports = router;
