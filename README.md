# 🦷 ChiriKaro – Dental Clinic Management Platform

**ChiriKaro** is a full-stack dental healthcare platform that connects patients, doctors, and dental clinics through a unified ecosystem. It simplifies clinic discovery, appointment booking, payments, patient management, and clinic operations with real-time updates.

🌐 **Live Application:** https://chirikaro.online  
📂 **Repository:** https://github.com/paralii/ChiriKaro

---

## 🚀 Key Features

### 👥 Multi-Role Ecosystem
- Dedicated dashboards for Patients, Doctors, Clinics, and Administrators.
- Role-Based Access Control (RBAC).
- Role-specific workflows and permissions.

### 📅 Appointment Management
- Clinic and doctor discovery.
- Appointment scheduling and slot allocation.
- Booking intents and appointment lifecycle management.
- Cancellation and refund workflows.

### ⚡ Real-Time Experience
- Live patient queue tracking.
- WebSocket-powered notifications.
- Real-time application updates.

### 💳 Payment & Financial Management
- Razorpay payment gateway integration.
- Digital patient wallets.
- Transaction ledger management.
- Refund requests and administrative approval.

### 🏥 Patient & Clinic Management
- Digital consultation records.
- Treatment plans and follow-up workflows.
- Doctor and clinic profile management.
- Patient appointment history.

### 🔐 Authentication & Security
- JWT Access and Refresh Tokens.
- Google OAuth 2.0.
- OTP Email Verification.
- Role-Based Access Control.
- Secure API architecture.

---

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React, TypeScript, Redux Toolkit, Tailwind CSS |
| Backend | Node.js, Express.js, TypeScript |
| Database | MongoDB, MongoDB Atlas |
| Caching | Redis |
| Real-Time | WebSockets |
| Authentication | JWT, Google OAuth 2.0 |
| Payments | Razorpay |
| Architecture | Clean Architecture |
| Cloud | AWS EC2, S3, CloudFront |
| DNS & Security | Route 53, ACM |
| Process Management | PM2 |
| Web Server | NGINX |
| CI/CD | GitHub Actions, AWS OIDC |
| Version Control | Git, GitHub |

---

## 🏗️ Architecture

The backend follows **Clean Architecture**, separating responsibilities into three primary layers:

- **Domain Layer:** Business entities, rules, and core logic.
- **Application Layer:** Use cases and application workflows.
- **Infrastructure Layer:** Database, external services, authentication, and integrations.

This separation improves maintainability, testability, and scalability.

---

## ☁️ AWS Deployment

ChiriKaro is deployed on AWS with separate frontend and backend hosting.

| Component | Service |
|---|---|
| Frontend Hosting | AWS S3 |
| CDN | AWS CloudFront |
| Backend Hosting | AWS EC2 |
| Database | MongoDB Atlas |
| DNS Management | AWS Route 53 |
| SSL Certificate | AWS Certificate Manager |
| Reverse Proxy | NGINX |
| Process Management | PM2 |
| CI/CD | GitHub Actions |

### CI/CD Pipeline

Implemented separate frontend and backend GitHub Actions workflows.

**Frontend Pipeline:**
- Automated build and lint checks.
- Deployment to AWS S3.
- CloudFront cache invalidation.

**Backend Pipeline:**
- Automated linting and build checks.
- SSH-based EC2 deployment.
- Dependency installation and application build.
- PM2 process restart.

**Security:** Configured AWS IAM OIDC federation to allow GitHub Actions to access AWS without storing long-lived AWS credentials.

---

## 💻 Local Development

### Prerequisites
- Node.js
- npm
- MongoDB
- Redis

### 1. Clone the Repository

```bash
git clone https://github.com/paralii/ChiriKaro.git
cd ChiriKaro
```

### 2. Install Dependencies

Frontend:

```bash
cd client
npm install
```

Backend:

```bash
cd ../server
npm install
```

### 3. Configure Environment Variables

Create environment files using the variables required by the frontend and backend configuration.

Configure your database connection, Redis connection, JWT secrets, Google OAuth credentials, email service, Razorpay credentials, and application URLs.

Never commit actual credentials or secret keys.

### 4. Run the Application

Start the frontend and backend using their respective development scripts defined in their `package.json` files.

---

## 🎯 Project Highlights

- Independently designed and developed a multi-role healthcare platform.
- Implemented end-to-end appointment and payment workflows.
- Built real-time patient queue management.
- Applied Clean Architecture to backend development.
- Implemented secure authentication and authorization.
- Configured AWS infrastructure and production deployment.
- Automated deployment using GitHub Actions and AWS OIDC.

---

## 👨‍💻 Developer

**Sabeeh Sadath**

Full Stack Developer | MERN Stack | TypeScript | AWS

- GitHub: https://github.com/paralii
- LinkedIn: https://www.linkedin.com/in/sabeeh-sadath
- Email: sabeehsadath.dev@gmail.com

---

*Built with a focus on simplifying dental healthcare management through technology.*
