// SecureGate Backend Server
// Inspired by enterprise access control systems
// CommonJS module system

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');
const { sanitizeMiddleware } = require('./utils/sanitize');
const setupSocketHandlers = require('./socket/socketHandler');
const { checkOverstayedVisitors } = require('./services/visitorService');

// Load env vars
dotenv.config();

const app = express();
const server = http.createServer(app);

// Socket.io setup
const io = new Server(server, {
    cors: {
        origin: 'http://localhost:5173',
        methods: ['GET', 'POST'],
        credentials: true
    }
});

// Make io accessible to routes
app.set('io', io);

// Setup socket handlers
setupSocketHandlers(io);

// Middleware
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(sanitizeMiddleware);

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/employees', require('./routes/employees'));
app.use('/api/access', require('./routes/access'));
app.use('/api/visitors', require('./routes/visitors'));
app.use('/api/visits', require('./routes/visits'));
app.use('/api/devices', require('./routes/devices'));
app.use('/api/attendance', require('./routes/attendance'));
app.use('/api/scheduling', require('./routes/shifts'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/audit', require('./routes/audit'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/visitor', require('./routes/visitorPortal'));
app.use('/api/cafeteria', require('./routes/cafeteria'));

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString(), service: 'SecureGate API' });
});

// Error handler (must be last)
app.use(errorHandler);

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
    console.error('Unhandled Rejection:', err.message);
});

// Connect to DB and start server
const PORT = process.env.PORT || 5000;

const startServer = async () => {
    await connectDB();

    server.listen(PORT, () => {
        console.log(`SecureGate API running on http://localhost:${PORT}`);
    });

    // Check for overstayed visitors every 2 minutes
    setInterval(() => {
        checkOverstayedVisitors(io);
    }, 2 * 60 * 1000);
};

startServer();
