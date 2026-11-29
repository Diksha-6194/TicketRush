const express = require('express');
const authenticate = require('../middleware/authenticate');
const authorizeEventWrites = require('../middleware/authorize-event-writes');

function createEventRouter(eventController) {
    const controller = eventController || require('../controllers/event.controller');
    const router = express.Router();

    router.get('/', controller.list);
    router.get('/:id', controller.getById);
    router.post('/', authenticate, authorizeEventWrites, controller.create);
    router.put('/:id', authenticate, authorizeEventWrites, controller.update);
    router.delete('/:id', authenticate, authorizeEventWrites, controller.remove);

    return router;
}

module.exports = createEventRouter;
