const router = require('express').Router();
const ctrl = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));

router.get('/users', ctrl.listUsers);
router.post('/technicians', ctrl.createTechnician);
router.patch('/users/:id/status', ctrl.setUserStatus);
router.get('/stats', ctrl.stats);
router.get('/activity', ctrl.activity);

router.route('/kb').get(ctrl.listDocs).post(ctrl.createDoc);
router.route('/kb/:id').put(ctrl.updateDoc).delete(ctrl.deleteDoc);

module.exports = router;
