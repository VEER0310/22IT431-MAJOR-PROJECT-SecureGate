# SecureGate — Project Documentation
## Enterprise Access Control, Time & Attendance, and Visitor Management System

---

## 1. Project Overview

**SecureGate** is a comprehensive, enterprise-grade web platform for managing physical access control, employee time & attendance, and visitor management. Built as a hardware-free, demo-ready MERN stack application, it simulates the functionality of systems like Matrix COSEC while being fully original.

### Tech Stack
| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, Tailwind CSS, React Router v6, Axios, Socket.IO Client |
| Backend | Node.js (v22), Express.js, Socket.IO, JWT, bcryptjs |
| Database | MongoDB (local, `enterprise_access_v2`) |
| Module System | CommonJS (backend), ESM (frontend) |
| Real-time | WebSocket via Socket.IO |

### Key Features Beyond Matrix COSEC
- **Visitor Self-Service Portal** — visitors register, request visits, get digital badges, self check-in/out
- **Reputation scoring** for visitors based on visit history
- **Real-time WebSocket** dashboards across all modules
- **Role-based data scoping** — each user sees only data relevant to their role
- **Anti-passback, man-trap, blocked users** enforcement
- **Audit trail** for every action in the system

---

## 2. System Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                    FRONTEND (React + Vite)                      │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  Admin/Employee Portal  │  Visitor Self-Service Portal  │  │
│  │  /login → /dashboard    │  /visitor/login → /visitor/*   │  │
│  └──────────────┬──────────┴──────────────┬────────────────┘  │
│                 │ Axios + JWT              │ Axios + JWT        │
├─────────────────┼─────────────────────────┼────────────────────┤
│                 ▼                         ▼                    │
│            BACKEND (Express.js + Socket.IO)                    │
│  ┌──────────────────────────────────────────────────────┐    │
│  │  Auth Middleware → Route → Controller → Service → DB   │    │
│  │  /api/auth/*     /api/users/*    /api/visitor/auth/*    │    │
│  │  /api/employees/* /api/visits/*   /api/visitor/*         │    │
│  │  /api/access/*   /api/devices/*  /api/attendance/*       │    │
│  │  /api/scheduling/* /api/notifications/* /api/reports/*   │    │
│  └──────────────────────┬───────────────────────────────┘    │
│                         │                                     │
│                         ▼                                     │
│               MongoDB (enterprise_access_v2)                  │
│  Collections: users, roles, employees, visitors, visits,      │
│  accesszones, accesspolicies, attendancelogs, deviceevents,   │
│  shifts, holidays, notifications, auditlogs                  │
└──────────────────────────────────────────────────────────────┘
```

### Module Dependencies
- **Auth** → Users, Roles
- **Access Control** → Zones, Policies, Device Events, Employees
- **Attendance** → Device Events, Shifts, Employees
- **Visitor Management** → Visitors, Visits, Notifications, Device Events
- **Reports** → All collections (read-only aggregation)

---

## 3. Roles & Permissions

### Role Matrix

| Module         | Super Admin | Admin      | HR            | Security        | Receptionist | Employee    | Visitor  |
|----------------|:-:          |:-:         |:-:            |:-:              |:-:           |:-:          |:-:       |
| Dashboard      | ✅ All      | ✅ All    | ✅ Dept       | ✅ Security    | ✅ Today     | ✅ Own     | ✅ Own  |
| Users          | ✅ CRUD     | ✅ CRUD   | ❌            | ❌             | ❌           | ❌         | ❌      |
| Employees      | ✅ CRUD     | ✅ CRUD   | ✅ CRUD       | ❌             | ❌           | ✅ Own     | ❌      |
| Visitors       | ✅ All      | ✅ All    | ❌            | ✅ All         | ✅ All       | ❌         | ❌      |
| Visits         | ✅ All      | ✅ All    | ❌            | ✅ All         | ✅ All       | ✅ Hosted  | ✅ Own  |
| Access Zones   | ✅ CRUD     | ✅ CRUD   | ❌            | ✅ CRUD        | ❌           | ❌         | ❌      |
| Access Policies| ✅ CRUD     | ✅ CRUD   | ❌            | ✅ CRUD        | ❌           | ❌         | ❌      |
| Device Sim     | ✅          | ✅        | ❌            | ✅             | ❌           | ❌         | ❌      |
| Attendance     | ✅ All      | ✅ All    | ✅ All        | ❌             | ❌           | ✅ Own     | ❌      |
| Cafeteria      | ✅ CRUD     | ✅ CRUD   | ❌            | ❌             | ❌           | ✅ Own     | ❌      |
| Shifts         | ✅ CRUD     | ✅ CRUD   | ✅ CRUD       | ❌             | ❌           | ❌         | ❌      |
| Holidays       | ✅ CRUD     | ✅ CRUD   | ✅ CRUD       | ❌             | ❌           | ❌         | ❌      |
| Reports        | ✅ All      | ✅ All    | ✅ Attendance | ✅ Access      | ✅ Visitors  | ❌         | ❌      |
| Audit Logs     | ✅ All      | ✅ All    | ❌            | ❌             | ❌           | ❌         | ❌      |
| Kiosk          | ✅          | ✅        | ❌            | ✅             | ✅           | ❌         | ❌      |
| Visitor Portal | ❌          | ❌        | ❌            | ❌             | ❌           | ❌         | ✅ Full |

---

## 4. Module Documentation

### 4.1 Authentication & RBAC
- **Login:** JWT access token (15 min) + refresh token (7 days)
- **Token refresh:** Automatic via axios interceptor on 401
- **Role-based routes:** Middleware `authorize(...roles)` checks user role
- **Session management:** Active sessions tracked, force-logout capability
- **Rate limiting:** 20 auth attempts per 15 minutes
- **Password:** bcrypt with 12 salt rounds

**API Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | /api/auth/login | Public | Login (rate limited) |
| POST | /api/auth/register | Public | Register (rate limited) |
| POST | /api/auth/refresh | Public | Refresh JWT token |
| POST | /api/auth/logout | Protected | Logout (revoke refresh token) |
| GET | /api/auth/me | Protected | Get current user profile |
| GET | /api/auth/sessions | Protected | List active sessions |
| POST | /api/auth/force-logout/:userId | Admin | Force logout a user |

### 4.2 Access Control
- **Zones:** Named areas with role restrictions, time restrictions, capacity limits
- **Policies:** Time-based rules per zone per role (days allowed, time window)
- **Anti-Passback:** Cannot re-enter without exit (checks last event per user per zone)
- **Device Simulation:** Virtual biometric/RFID/QR events trigger access checks

**Access Validation Flow:**
1. Check zone exists and is active
2. Check user role is allowed in zone
3. Check time restrictions (day of week, time window)
4. Check access policies (time/role matching)
5. Check employee's assigned zones
6. Check anti-passback (last event)
7. Grant or deny with reason code

### 4.3 Time & Attendance
- **Shift types:** Fixed, Flexible, Rotational
- **Auto-calculation:** Device events trigger attendance log creation
- **Statuses:** Present, Late, Early Exit, Overtime, Absent
- **Grace period:** Configurable per shift
- **Correction workflow:** Request → HR approval → audit trail
- **Monthly reports:** Summary with total days, present, late, overtime

### 4.4 Visitor Management (Admin/Receptionist Side)
- **Visitor profiles:** Contact info, ID proof, company, visit history
- **Blacklist:** Hard block with reason, audit log
- **Watchlist:** Soft flag with reason (access allowed, security notified)
- **Reputation score:** 0-100, affected by overstays and violations
- **Visit lifecycle:** Scheduled → Approved → Checked-In → Completed/Overstayed
- **Overstay detection:** Background job every 2 minutes checks expired visits

### 4.5 Visitor Self-Service Portal
- **Separate portal:** `/visitor/login`, `/visitor/register`
- **Self-registration:** Full name, email, phone, password, company, ID proof + OTP verification
- **Visit request:** Search host by name/department, select time window and zone
- **Digital badge:** Color-coded by category (Regular/Monitored/Restricted), shows QR, OTP
- **Self check-in/out:** Validates time window, blacklist status, creates device events
- **Dashboard:** Stats, reputation score visualization, upcoming visits, active visit card
- **Notifications:** Real-time via WebSocket

### 4.6 Reception Kiosk
- **Full-screen mode:** Touch-optimized, large buttons
- **Search visitors:** By name, phone, or visit ID
- **Check-in flow:** Search → Verify → Check-in → Badge view
- **Check-out:** One-click checkout for visitors currently inside
- **Live list:** "Who's inside right now" updates in real-time

### 4.7 Reports & Analytics
- **Dashboard stats:** Total users, employees, visitors, today's attendance, active visits
- **Attendance report:** Date range, department filter, CSV export
- **Visitor report:** Date range, host, status filter
- **Access report:** Zone filter, event type, date range
- **CSV export:** Download attendance and visitor reports

### 4.8 Audit Logs
- **Immutable logging:** Every action creates an audit record
- **Fields:** Actor, action, target, details, IP, timestamp
- **No delete/edit API** — audit logs are append-only
- **Scoped:** Non-admin users see only their own actions
- **Filterable:** By actor, action type, date range

### 4.9 Notifications
- **Types:** Host approval, visitor arrival, overstay, unauthorized access, attendance correction
- **Storage:** MongoDB with read/unread status
- **Real-time:** WebSocket (Socket.IO) events
- **Per-user:** Each user sees only their own notifications

---

## 5. User Flows

### Flow 1: Visitor Self-Registration to Exit
1. Visitor visits `/visitor/register`
2. Fills form: name, email, phone, password, company, ID proof
3. Submits → receives OTP (shown on screen for demo)
4. Enters OTP → account verified → redirected to login
5. Logs in at `/visitor/login`
6. Dashboard shows stats, quick actions
7. Clicks "Request Visit" → searches host → fills details → submits
8. Host receives notification → approves visit
9. Visitor sees badge with QR code and OTP
10. Clicks "Self Check-In" → system validates → status changes to checked-in
11. Host notified of arrival
12. Visitor overstays → status auto-changes → host + security notified
13. Clicks "Self Check-Out" → visit completed → summary shown
14. Audit trail shows full lifecycle

### Flow 2: Employee Entry & Attendance
1. Security opens Device Simulation
2. Selects employee user, zone (Main Gate), event (Entry)
3. Submits → system checks access policies, anti-passback
4. Access granted → device event logged → attendance auto-created
5. Dashboard updates in real-time (WebSocket)
6. End of day: exit event → attendance log updated with total hours

### Flow 3: Unauthorized Access
1. Security simulates employee entering Server Room outside hours
2. System checks time-based policy → denied
3. Event logged with denial reason
4. Security notification created
5. Audit log records the attempt

### Flow 4: Attendance Correction
1. Employee marked late due to device event timing
2. Opens Attendance page → sees correction request button
3. Submits correction with reason
4. HR sees pending correction → approves
5. Attendance updated with audit trail

### Flow 5: Kiosk Check-In
1. Receptionist opens `/kiosk` (full-screen mode)
2. Visitor walks in → receptionist searches by name/phone
3. Finds scheduled visit → verifies OTP
4. Clicks "Check In" → host notified → badge displayed

---

## 6. Test Cases

| # | Scenario | Steps | Expected Result | Verify In |
|---|----------|-------|-----------------|-----------|
| 1 | Visitor self-registers and completes visit | Register → OTP → Login → Request → Host approves → Check-in → Check-out | Visit status: completed | Visits page |
| 2 | Receptionist kiosk check-in | Login as receptionist → /kiosk → Search → Check-in | Visit checked-in, host notified | Kiosk, Notifications |
| 3 | Blacklisted visitor denied | Toggle blacklist → Visitor tries login | Login blocked | Login page |
| 4 | Watchlisted visitor | Set watchlist flag → Visitor logs in | Warning shown, access allowed | Visitor dashboard |
| 5 | Host approval required | Visitor requests → Status: scheduled → Host approves | Status: approved, OTP shown | Visits |
| 6 | Overstay detection | Check-in → Wait past scheduledOut → System detects | Status: overstayed | Visits |
| 7 | Employee restricted zone | Device sim: employee + server room + off-hours → Deny | Event type: denied | Device events |
| 8 | Anti-passback | Entry → Entry again (no exit) → Denied | Anti-passback violation | Device events |
| 9 | Man-trap | Entry Zone A → Entry Zone B without exit A → Check | Anti-passback check per zone | Device events |
| 10 | Late attendance | Device entry after shift start + grace | Status: late | Attendance |
| 11 | Attendance correction | Request correction → HR approves | Updated, audit trail | Attendance |
| 12 | Concurrent device events | Multiple simulations quickly | All logged correctly | Device events |
| 13 | Guard tour | Security enters zones in sequence | Events logged per zone | Audit logs |
| 14 | Super Admin audit | Login as admin → View all audit logs | Full action history | Audit page |
| 15 | CSV export | Reports → Attendance → Export CSV | File downloads | Reports page |
| 16 | Emergency awareness | Admin flags emergency | Visitors see alerts | Visitor dashboard |
| 17 | Force logout | Admin → Force logout another user | Session revoked | Auth/Sessions |

---

## 7. Database Schema

| Collection | Key Fields | References |
|-----------|-----------|-----------|
| **users** | name, email, passwordHash, role, isActive, refreshTokens, lastLogin | role → roles |
| **roles** | name (enum: 8 roles), permissions[] | — |
| **employees** | userId, employeeId, department, designation, shift, accessZones[], phone | userId → users, shift → shifts, accessZones → accesszones |
| **visitors** | name, phone, email, company, idType, idNumber, isBlacklisted, linkedUserId, reputationScore, isWatchlisted | linkedUserId → users |
| **visits** | visitor, host, purpose, scheduledIn/Out, actualIn/Out, status, otp, qrCode, zone, auditTrail[] | visitor → visitors, host → users, zone → accesszones |
| **accesszones** | name, description, allowedRoles[], timeRestrictions, maxCapacity, currentOccupancy | allowedRoles → roles |
| **accesspolicies** | name, zone, roles[], timeFrom, timeTo, daysAllowed[], isActive | zone → accesszones, roles → roles |
| **attendancelogs** | employee, date, shift, checkIn, checkOut, status, totalHours, correctionRequested | employee → employees, shift → shifts |
| **deviceevents** | deviceType, deviceId, userId, visitorId, zone, eventType, antiPassbackViolation | userId → users, zone → accesszones |
| **shifts** | name, type, startTime, endTime, gracePeriod, breakDuration, weeklyOffs[] | — |
| **holidays** | name, date, type, description | — |
| **notifications** | recipient, type, message, isRead, relatedId | recipient → users |
| **auditlogs** | actor, actorName, action, target, targetId, details, ip, timestamp | actor → users |

---

## 8. API Endpoints Reference

### Authentication
| Method | Endpoint | Auth | Roles |
|--------|----------|------|-------|
| POST | /api/auth/login | Public | — |
| POST | /api/auth/register | Public | — |
| POST | /api/auth/refresh | Public | — |
| POST | /api/auth/logout | JWT | All |
| GET | /api/auth/me | JWT | All |

### Visitor Portal (separate from admin)
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | /api/visitor/auth/register | Public | Self-register with OTP |
| POST | /api/visitor/auth/login | Public | Visitor login |
| POST | /api/visitor/auth/verify-otp | Public | Verify registration OTP |
| GET | /api/visitor/dashboard | JWT (Visitor) | Dashboard data |
| POST | /api/visitor/visits | JWT (Visitor) | Request visit |
| GET | /api/visitor/visits | JWT (Visitor) | My visits list |
| GET | /api/visitor/visits/:id | JWT (Visitor) | Visit detail + badge |
| POST | /api/visitor/visits/:id/checkin | JWT (Visitor) | Self check-in |
| POST | /api/visitor/visits/:id/checkout | JWT (Visitor) | Self check-out |
| GET | /api/visitor/profile | JWT (Visitor) | Profile data |
| PUT | /api/visitor/profile | JWT (Visitor) | Update profile |
| GET | /api/visitor/hosts | JWT (Visitor) | Search hosts |

### Users, Employees, Access, etc.
| Method | Endpoint | Auth | Roles |
|--------|----------|------|-------|
| GET/POST | /api/users | JWT | Admin |
| GET/PUT/DELETE | /api/users/:id | JWT | Admin |
| GET/POST | /api/employees | JWT | HR+ |
| GET/POST | /api/access/zones | JWT | Security+ |
| GET/POST | /api/access/policies | JWT | Security+ |
| POST | /api/devices/simulate | JWT | Security+ |
| GET | /api/attendance | JWT | HR+ / Employee (own) |
| GET/POST | /api/scheduling/shifts | JWT | HR+ |
| GET/POST | /api/scheduling/holidays | JWT | HR+ |
| GET | /api/reports/dashboard | JWT | All |
| GET | /api/audit | JWT | Admin (all) / Others (own) |
| GET | /api/notifications | JWT | All (own) |

---

## 9. Faculty Presentation Demo Script

### Setup (2 min)
1. Start MongoDB: `mongosh` to verify
2. Start backend: `cd backend && node server.js`
3. Start frontend: `cd frontend && npm run dev`
4. Open http://localhost:5173

### Demo Sequence (15-20 min)

**Act 1: System Overview (Super Admin — 3 min)**
- Login: admin@securegate.com / Admin@1234
- Show dashboard: users, employees, visitors, attendance stats
- Show Users page: all role-based accounts
- Show Audit Logs: all system activity
- **Talking point:** "Complete RBAC with 8 roles, JWT auth, immutable audit trail"

**Act 2: Access Control (Security — 3 min)**
- Login: security@securegate.com / Security@1234
- Show Access Zones: Main Gate, Server Room, etc.
- Show Access Policies: time-based rules per zone
- Device Simulation: simulate employee entry → access granted
- Device Simulation: simulate entry to restricted zone outside hours → denied
- **Talking point:** "Anti-passback enforcement, time-based policies, denied event with reason code"

**Act 3: Visitor Self-Service Portal (3 min)**
- Open new tab: /visitor/register
- Register as a new visitor → show OTP on screen
- Login → visitor dashboard with reputation score
- Request a visit → select host, purpose, time
- **Most impressive:** Digital badge modal with QR code, OTP, color-coded category
- Self check-in → status updates
- **Talking point:** "Visitors manage their own lifecycle — no receptionist needed"

**Act 4: Reception Kiosk (2 min)**
- Login: reception@securegate.com / Reception@1234
- Navigate to /kiosk → full-screen mode
- Search for visitor → check-in → badge display
- Show "visitors inside" live list
- **Talking point:** "Touch-optimized kiosk for walk-in visitors"

**Act 5: Attendance & HR (2 min)**
- Login: hr@securegate.com / HR@1234
- Show attendance logs → filter by date
- Show correction approval workflow
- Show shifts and holidays management
- **Talking point:** "Auto-derived from device events, correction workflow with audit"

**Act 6: Reports & Export (1 min)**
- Show Reports page → attendance, visitor, access reports
- Download CSV → show file
- **Talking point:** "All reports exportable, filterable by date/department"

### Anticipated Faculty Questions
| Question | Answer |
|----------|--------|
| "Is this using real hardware?" | "No — all hardware is simulated via UI. The Device Simulation page triggers the same backend logic that real devices would." |
| "How is the visitor checked in?" | "Three ways: self check-in via visitor portal, receptionist check-in via kiosk, or device simulation." |
| "What prevents unauthorized access?" | "Multi-layer: role-based policies, time restrictions, zone assignment checks, anti-passback enforcement." |
| "Can this handle concurrent users?" | "Yes — WebSocket broadcasts and MongoDB handles concurrent operations." |

---

## 10. Completed vs Enhancement Opportunities

### ✅ Completed
- 8 user roles with granular permissions
- JWT authentication with refresh tokens
- Visitor self-service portal (register, login, request visit, badge, self check-in/out)
- Access zone and policy management
- Time-based access control
- Anti-passback enforcement
- Device event simulation
- Automatic attendance from device events
- Attendance correction workflow
- Shift and holiday management
- Real-time notifications (WebSocket)
- Immutable audit logging
- Reception kiosk
- Data scoping per role
- CSV export for reports
- Reputation scoring for visitors
- Blacklist and watchlist system

### 🔮 Enhancement Opportunities (with real hardware)
- Biometric device integration (fingerprint, face recognition)
- Physical door controller API
- RFID card encoding and scanning
- IP camera snapshot on access event
- Actual email/SMS via SendGrid/Twilio
- Multi-floor building map with zone positions
- Mobile app for employee self-service
- Payroll integration via API
- Multi-location/multi-building support
- Visitor badge printing via thermal printer
