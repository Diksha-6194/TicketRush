const express = require('express');
const authenticate = require('../middleware/authenticate');
const paymentController = require('../controllers/payment.controller');

const router = express.Router();

router.post('/', authenticate, paymentController.simulate);
router.get('/my', authenticate, paymentController.listMine);
router.get('/:bookingId', authenticate, paymentController.getByBookingId);

module.exports = router;
