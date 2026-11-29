const express = require('express');
const authenticate = require('../middleware/authenticate');
const bookingController = require('../controllers/booking.controller');

const router = express.Router();

router.post('/', authenticate, bookingController.create);
router.get('/my', authenticate, bookingController.listMine);
router.get('/:id', authenticate, bookingController.getById);
router.post('/:id/cancel', authenticate, bookingController.cancel);

module.exports = router;
