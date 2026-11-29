const jwt = require('jsonwebtoken');

const isValidEmail = (email) =>
    email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const issueToken = (user) => {
    const expiresIn = process.env.JWT_EXPIRES_IN || '1h';
    const token = jwt.sign(
        { sub: user.id, role: user.role },
        process.env.JWT_SECRET,
        {
            expiresIn,
            issuer: 'ticketrush-auth',
            audience: 'ticketrush-api'
        }
    );
    return { token, expiresIn };
};

function createAuthController(authService) {
    const signup = async (req, res, next) => {
        try {
            if (Object.hasOwn(req.body || {}, 'role')) {
                return res.status(400).json({
                    success: false,
                    message: 'Role cannot be assigned during signup'
                });
            }

            const { name, email, password } = req.body || {};
            const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

            if (
                typeof name !== 'string' ||
                typeof password !== 'string' ||
                !name.trim() ||
                name.trim().length > 100 ||
                !isValidEmail(normalizedEmail) ||
                Array.from(password).length < 8 ||
                Buffer.byteLength(password, 'utf8') > 72
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'Provide a name (up to 100 characters), valid email, and password with at least 8 characters'
                });
            }

            const user = await authService.signup(name.trim(), normalizedEmail, password);
            const auth = issueToken(user);

            return res.status(201).json({
                success: true,
                message: 'User registered successfully',
                user,
                ...auth
            });
        } catch (error) {
            return next(error);
        }
    };

    const login = async (req, res, next) => {
        try {
            const { email, password } = req.body || {};
            const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

            if (
                !isValidEmail(normalizedEmail) ||
                typeof password !== 'string' ||
                !password ||
                Buffer.byteLength(password, 'utf8') > 72
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'A valid email and password of at most 72 UTF-8 bytes are required'
                });
            }

            const user = await authService.login(normalizedEmail, password);
            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: 'Invalid email or password'
                });
            }

            return res.status(200).json({
                success: true,
                message: 'Login successful',
                user,
                ...issueToken(user)
            });
        } catch (error) {
            return next(error);
        }
    };

    const me = async (req, res, next) => {
        try {
            const user = await authService.getUserById(req.auth.userId);
            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: 'Authentication required'
                });
            }

            return res.status(200).json({ success: true, user });
        } catch (error) {
            return next(error);
        }
    };

    return { signup, login, me };
}

module.exports = { createAuthController };
