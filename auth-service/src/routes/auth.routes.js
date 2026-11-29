const express = require('express');
const router = express.Router();
const authService = require('../services/auth.service');

const { createAuthController } = require('../controllers/auth.controller');
const authenticate = require('../middleware/authenticate');
const { signup, login, me } = createAuthController(authService);

router.post('/signup', signup);
router.post('/login', login);
router.get('/me', authenticate, me);

module.exports = router;