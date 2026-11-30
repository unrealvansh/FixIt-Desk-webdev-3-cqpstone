const router = require('express').Router();
const ctrl = require('../controllers/ticketController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect); // router-level middleware: every ticket route needs a logged-in user

router.route('/')
  .post(authorize('resident'), ctrl.create)
  .get(ctrl.list); // scoped by role inside the service

router.get('/:id', ctrl.get);
router.post('/:id/comments', ctrl.comment);
router.patch('/:id/assign', authorize('admin'), ctrl.assign);
router.patch('/:id/status', authorize('technician'), ctrl.updateStatus);
router.patch('/:id/cancel', authorize('resident', 'admin'), ctrl.cancel);
router.post('/:id/feedback', authorize('resident'), ctrl.feedback);

module.exports = router;
