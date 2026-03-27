# SecureGate — Enterprise Access, Attendance & Visitor Management System

A complete, modular, enterprise-grade Access Control, Time & Attendance, and Visitor Management web platform. Built with the MERN stack (MongoDB, Express, React, Node.js). All hardware actions are simulated via UI — no physical devices required.

Inspired by enterprise access control systems.

## Tech Stack

- **Backend**: Node.js + Express + MongoDB (Mongoose) + Socket.io
- **Frontend**: React 18 + Vite + Tailwind CSS + Chart.js
- **Auth**: JWT (access + refresh tokens) with bcryptjs
- **Real-time**: Socket.io for live dashboard updates

## Quick Start

### Prerequisites
- Node.js v22.x
- npm v10.x
- MongoDB running locally on `mongodb://localhost:27017`

### Backend

```bash
cd backend
npm install
node seed/seedRoles.js   # Run once to seed roles + Super Admin
npm run dev              # Starts on http://localhost:5000
```

### Frontend

```bash
cd frontend
npm install
npm run dev              # Starts on http://localhost:5173
```

### Default Super Admin Login
- **Email**: admin@securegate.com
- **Password**: Admin@1234

## Modules

| Module                | Description                                                           |
|--------               |-------------                                                          |
| Auth & RBAC           | JWT login, 7 roles, permission matrix, session management             |
| Access Control        | Zones, time-based policies, anti-passback, virtual door buttons       |
| Time & Attendance     | Shift-based, auto-derived from access events, correction workflow     |
| Visitor Management    | Full lifecycle, OTP/QR, blacklist, overstay detection, kiosk UI       |
| Device Simulation     | Virtual biometric/RFID/QR/door events, real-time processing           |
| Dashboards            | Role-based, real-time via WebSocket, charts & widgets                 |
| Reports & Analytics   | Attendance/visitor/access reports, CSV export, Chart.js               |
| Notifications         | In-app alerts, simulated email/SMS, bell icon with unread count       |
| Audit Logs            | Immutable, filterable, every critical action logged                   |

## Roles
  
- Super Admin (full access)
- Admin
- HR
- Security
- Receptionist
- Employee
- Visitor Host

## Project Structure

```
backend/
├── config/db.js
├── controllers/ (10 controllers)
├── middleware/ (auth.js, errorHandler.js)
├── models/ (13 Mongoose models)
├── routes/ (12 route files)
├── services/ (4 service modules)
├── socket/socketHandler.js
├── seed/seedRoles.js
├── utils/
└── server.js

frontend/
├── src/
│   ├── components/ (7 reusable components)
│   ├── context/ (Auth, Theme, Socket)
│   ├── layouts/DashboardLayout.jsx
│   ├── pages/ (14 page components)
│   ├── services/api.js
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── vite.config.js
├── tailwind.config.js
└── postcss.config.js
```

## Security Features

- bcryptjs with 12 salt rounds
- JWT secrets from .env (never hardcoded)
- CORS restricted to localhost:5173
- Input sanitization (NoSQL injection prevention)
- Rate limiting on auth routes
- Helmet.js HTTP security headers
- Immutable audit logs

## License

Academic use only.
