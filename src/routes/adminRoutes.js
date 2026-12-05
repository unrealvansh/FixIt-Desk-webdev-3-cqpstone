const router = require('express').Router();
const ctrl = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));

router.get('/overview', ctrl.overview);
router.get('/users', ctrl.listUsers);
router.post('/technicians', ctrl.createTechnician);
router.patch('/users/:id/status', ctrl.setUserStatus);
router.get('/activity', ctrl.activity);
router.get('/export.csv', ctrl.exportCsv);

module.exports = router;
