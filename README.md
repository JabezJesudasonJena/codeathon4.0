# EduConnect - Offline-First Educational Platform

A comprehensive educational technology platform designed for low-connectivity environments, enabling students to learn offline and teachers to manage content through an intuitive dashboard.

## Architecture Overview

```
┌─────────────────┐     ┌──────────────┐     ┌─────────────────┐
│  Student Mobile  │◄───►│  Edge Server │◄───►│  Cloud Backend  │
│   App (Flutter)  │     │ (Raspberry Pi)│     │  (Node/Express) │
└─────────────────┘     └──────────────┘     └────────┬────────┘
                                                       │
                                              ┌────────▼────────┐
                                              │ Teacher Dashboard│
                                              │    (React.js)   │
                                              └─────────────────┘
```

## Project Structure

```
codeathon/
├── backend/          # Node.js + Express API server
├── teacher-dashboard/ # React.js teacher web interface
├── mobile-app/       # Flutter student mobile application
├── edge-server/      # Raspberry Pi local content server
└── docs/             # Project documentation
```

## Components

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Mobile App | Flutter (Dart) | Student offline learning app |
| Backend API | Node.js + Express | REST API, auth, sync |
| Teacher Dashboard | React.js | Content management, analytics |
| Edge Server | Node.js on Raspberry Pi | Local content hosting |
| Cloud Database | PostgreSQL / Firebase | Centralized data storage |
| Offline Database | SQLite | Local device storage |

## Quick Start

### 🐳 Using Docker (Recommended)
```bash
docker-compose up -d
```

### 🔧 Manual Setup

#### Backend API
```bash
cd backend
npm install
cp .env.example .env
npm run migrate
npm run dev
```

#### Teacher Dashboard
```bash
cd teacher-dashboard
npm install
npm start
```

#### Edge Server
```bash
cd edge-server
npm install
cp .env.example .env
npm run dev
```

#### Mobile App
```bash
cd mobile-app
flutter pub get
flutter run
```

## Key Features

- **Offline-First Learning** - Full content access without internet
- **Adaptive Learning** - Content difficulty adjusts to student performance
- **Smart Sync** - Bandwidth-efficient data synchronization
- **Low Power Optimization** - Works on low-end devices
- **Local Content Distribution** - P2P and edge server content sharing

## Access Points

- **API Server:** http://localhost:3000
- **Teacher Dashboard:** http://localhost:3001
- **Edge Server:** http://raspberry-pi-ip:8080

## License

MIT

