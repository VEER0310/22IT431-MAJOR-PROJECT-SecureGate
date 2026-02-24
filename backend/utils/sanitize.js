// Input sanitization utility to prevent NoSQL injection
// Inspired by enterprise access control systems

const sanitize = (obj) => {
    if (obj instanceof Object) {
        for (const key in obj) {
            if (typeof obj[key] === 'string') {
                // Remove $ and . operators that could be used for NoSQL injection
                obj[key] = obj[key].replace(/\$/g, '').replace(/\.\./g, '');
            } else if (obj[key] instanceof Object) {
                sanitize(obj[key]);
            }
        }
    }
    return obj;
};

const sanitizeMiddleware = (req, res, next) => {
    if (req.body) req.body = sanitize(req.body);
    if (req.query) req.query = sanitize(req.query);
    if (req.params) req.params = sanitize(req.params);
    next();
};

module.exports = { sanitize, sanitizeMiddleware };
