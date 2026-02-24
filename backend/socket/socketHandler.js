// Socket.io event handler for real-time dashboard updates
// Inspired by enterprise access control systems

const jwt = require('jsonwebtoken');

const setupSocketHandlers = (io) => {
    // Authentication middleware for socket connections
    io.use((socket, next) => {
        const token = socket.handshake.auth.token;
        if (!token) {
            return next(new Error('Authentication required'));
        }
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            socket.userId = decoded.id;
            socket.userRole = decoded.role;
            next();
        } catch (error) {
            next(new Error('Invalid token'));
        }
    });

    io.on('connection', (socket) => {
        console.log(`[Socket] User connected: ${socket.userId}`);

        // Join role-based rooms
        if (socket.userRole) {
            socket.join(`role_${socket.userRole}`);
        }
        socket.join(`user_${socket.userId}`);

        // Join dashboard room
        socket.on('join_dashboard', (dashboardType) => {
            socket.join(`dashboard_${dashboardType}`);
            console.log(`[Socket] User ${socket.userId} joined ${dashboardType} dashboard`);
        });

        // Leave dashboard room
        socket.on('leave_dashboard', (dashboardType) => {
            socket.leave(`dashboard_${dashboardType}`);
        });

        // Handle disconnection
        socket.on('disconnect', () => {
            console.log(`[Socket] User disconnected: ${socket.userId}`);
        });
    });

    return io;
};

module.exports = setupSocketHandlers;
