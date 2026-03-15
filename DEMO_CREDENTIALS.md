# SecureGate — Demo Credentials

> Enterprise Access Control, Time & Attendance, and Visitor Management System

## Login Credentials

| Role | Email | Password | Key Capabilities |
|------|-------|----------|-----------------|
| **Super Admin** | admin@securegate.com | Admin@1234 | Full system control, permission management, all audit logs |
| **Admin** | admin2@securegate.com | Admin@1234 | All module management, user CRUD, reports |
| **HR Manager** | hr@securegate.com | HR@1234 | Attendance, shifts, holidays, corrections, employee management |
| **Security Officer** | security@securegate.com | Security@1234 | Access zones, device simulation, monitoring, alerts |
| **Receptionist** | reception@securegate.com | Reception@1234 | Visitor check-in/out, kiosk mode, visitor management |
| **Employee** | employee@securegate.com | Employee@1234 | Own attendance, own dashboard, visitor hosting |
| **Visitor Host** | host@securegate.com | Host@1234 | Pre-register visitors, approve/reject visit requests |
| **Visitor** | visitor@securegate.com | Visitor@1234 | Self-service portal: request visits, view badge, self check-in/out |

## Login URLs

- **Admin/Employee Portal:** http://localhost:5173/login
- **Visitor Self-Service Portal:** http://localhost:5173/visitor/login
- **Visitor Registration:** http://localhost:5173/visitor/register

## Recommended Demo Order

1. **Super Admin** → Show dashboard, users, roles, audit logs
2. **Security Officer** → Device simulation, access zones, monitoring
3. **HR Manager** → Attendance, shifts, holidays, correction approval
4. **Receptionist** → Kiosk mode, visitor check-in/out
5. **Visitor Host** → Pre-register visitors, approve visit requests
6. **Visitor (self-service)** → Register, request visit, view badge, self check-in/out
7. **Employee** → Own attendance, dashboard

## Quick Test Scenarios

1. Login as **Visitor** → Request visit to **Host** → Switch to **Host** → Approve → Switch to **Visitor** → View badge → Self check-in → Self check-out
2. Login as **Security** → Device simulation → Entry event → Check attendance auto-logging
3. Login as **HR** → View attendance → Approve correction request
4. Login as **Receptionist** → Open kiosk → Search visitor → Check-in with OTP
