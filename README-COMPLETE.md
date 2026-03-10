# Offline-First Educational Platform

A comprehensive educational platform designed for remote schools with limited internet connectivity. The platform consists of multiple components that work together to provide seamless offline education delivery.

## 🏗️ System Architecture

```
┌─────────────────────┐    ┌──────────────────────┐    ┌─────────────────────┐
│   Student Mobile    │    │   Teacher Dashboard  │    │   Cloud Backend     │
│   App (Flutter)     │◄──►│   (React.js)        │◄──►│   (Node.js)         │
└─────────────────────┘    └──────────────────────┘    └─────────────────────┘
           │                           │                           │
           │                           │                           │
           └───────────┐                │                           │
                       │                │                           │
                       ▼                ▼                           │
           ┌─────────────────────────────────────┐                  │
           │     Raspberry Pi Edge Server        │◄─────────────────┘
           │     (Local WiFi Hotspot)            │
           │     - Content Caching               │
           │     - Offline Synchronization       │
           │     - Local Authentication          │
           │     - Real-time Updates             │
           └─────────────────────────────────────┘
```

## 📱 Core Components

### 1. Student Mobile Application
- **Technology**: Flutter with SQLite
- **Features**: 
  - Offline-first architecture
  - Lesson viewing and quiz taking
  - Progress tracking
  - Material downloads
  - Real-time sync when online

### 2. Teacher Dashboard
- **Technology**: React.js with Chart.js
- **Features**:
  - Student progress analytics
  - Lesson and quiz management
  - Content creation tools
  - Class performance insights

### 3. Cloud Backend API
- **Technology**: Node.js with PostgreSQL
- **Features**:
  - RESTful API architecture
  - JWT authentication
  - File upload management
  - Analytics and reporting

### 4. Raspberry Pi Edge Server
- **Technology**: Node.js with SQLite
- **Features**:
  - WiFi hotspot for local connectivity
  - Content caching and offline delivery
  - Bidirectional data synchronization
  - Local user authentication

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- PostgreSQL (for cloud backend)
- Flutter SDK (for mobile app)
- Raspberry Pi 4+ (for edge server)
- React development environment

### Cloud Backend Setup

```bash
cd backend/
npm install
cp .env.example .env
# Configure PostgreSQL connection in .env
npm run setup:db
npm start
```

### Teacher Dashboard Setup

```bash
cd teacher-dashboard/
npm install
npm start
# Access at http://localhost:3000
```

### Student Mobile App Setup

```bash
cd student-mobile-app/
flutter pub get
flutter run
```

### Raspberry Pi Edge Server Setup

```bash
# On your Raspberry Pi
cd edge-server/
sudo chmod +x scripts/setup-raspberry-pi.sh
sudo ./scripts/setup-raspberry-pi.sh

# After setup
./scripts/start.sh
```

## 🔧 Configuration

### Environment Variables

#### Backend (.env)
```env
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://user:password@localhost:5432/eduplatform
JWT_SECRET=your-secret-key
UPLOAD_PATH=./uploads
MAX_FILE_SIZE=10485760
```

#### Edge Server
```env
NODE_ENV=production
PORT=3001
CLOUD_API_URL=https://your-cloud-api.com/api
EDGE_ID=edge-001
EDGE_SECRET=your-edge-secret
WIFI_SSID=EduPlatform-School
WIFI_PASSWORD=education2024
```

## 📊 Database Schema

### Main Entities
- **Users**: Students, Teachers, Administrators
- **Lessons**: Educational content with materials
- **Quizzes**: Assessments with questions and answers
- **Progress**: Student learning progress tracking
- **Analytics**: Usage statistics and performance data

### Relationships
```sql
Users (1:N) → UserProgress (N:1) ← Lessons
Lessons (1:N) → Quizzes
Users (1:N) → QuizAttempts (N:1) ← Quizzes
```

## 🔄 Offline Synchronization

The platform implements a robust offline-first approach:

1. **Content Download**: Lessons, quizzes, and materials are cached locally
2. **Offline Operations**: Students can access content and take quizzes offline
3. **Queue Management**: Actions are queued when offline and synced when connected
4. **Conflict Resolution**: Smart merging of data when conflicts occur
5. **Incremental Sync**: Only changed data is synchronized to minimize bandwidth

### Sync Process Flow
```
Edge Server ←→ Student Devices (WiFi Hotspot)
     ↕
Cloud Backend (When Internet Available)
     ↕
Teacher Dashboard (Web Interface)
```

## 🛡️ Security Features

- **JWT Authentication**: Secure token-based authentication
- **Role-Based Access Control**: Student, Teacher, and Admin roles
- **Data Encryption**: Sensitive data encrypted in transit and at rest
- **WiFi Security**: WPA2 protection for local hotspot
- **Input Validation**: Comprehensive input sanitization
- **Rate Limiting**: API protection against abuse

## 📈 Analytics & Reporting

### Teacher Analytics
- Student progress tracking
- Quiz performance insights
- Learning time analysis
- Engagement metrics

### System Analytics
- Device usage statistics
- Content popularity
- Sync performance
- Network connectivity patterns

## 🔧 API Endpoints

### Authentication
```
POST /api/auth/login
POST /api/auth/register
POST /api/auth/logout
GET  /api/auth/me
```

### Lessons
```
GET    /api/lessons
GET    /api/lessons/:id
POST   /api/lessons
PUT    /api/lessons/:id
DELETE /api/lessons/:id
```

### Quizzes
```
GET    /api/quizzes
POST   /api/quiz-attempts
GET    /api/quiz-attempts/:userId
```

### Progress
```
GET    /api/progress/:userId
POST   /api/progress
PUT    /api/progress/:id
```

## 📱 Mobile App Features

### Core Functionality
- **Lesson Browser**: Browse and search available lessons
- **Offline Reading**: Read lessons without internet
- **Quiz Engine**: Take quizzes with instant feedback
- **Progress Tracking**: Monitor learning progress
- **Material Downloads**: Download PDFs, videos, images

### Technical Implementation
- **State Management**: Provider pattern for app state
- **Local Database**: SQLite for offline data storage
- **HTTP Client**: Dio for API communication with retry logic
- **File Management**: Local file storage for materials

## 🖥️ Teacher Dashboard Features

### Content Management
- **Lesson Editor**: Rich text editor for creating lessons
- **Quiz Builder**: Interactive quiz creation interface
- **Material Upload**: File upload for lesson materials
- **Content Organization**: Categorize by grade and subject

### Analytics Dashboard
- **Performance Charts**: Visual progress tracking
- **Student Insights**: Individual student analytics
- **Class Overview**: Aggregate class performance
- **Export Reports**: PDF and CSV exports

## 🔄 Deployment

### Production Environment

#### Cloud Backend (AWS/DigitalOcean)
```bash
# Using Docker
docker build -t eduplatform-backend .
docker run -p 3000:3000 eduplatform-backend
```

#### Teacher Dashboard (Netlify/Vercel)
```bash
npm run build
# Deploy build/ directory
```

#### Mobile App (App Stores)
```bash
# Android
flutter build apk --release

# iOS
flutter build ios --release
```

#### Edge Server (Raspberry Pi)
```bash
# Automated setup script included
sudo ./scripts/setup-raspberry-pi.sh
```

## 🔧 Development

### Project Structure
```
codeathon/
├── backend/                 # Node.js API server
│   ├── routes/             # API routes
│   ├── middleware/         # Express middleware
│   ├── models/             # Database models
│   └── utils/              # Utility functions
├── teacher-dashboard/       # React.js frontend
│   ├── src/components/     # React components
│   ├── src/pages/          # Page components
│   └── src/services/       # API services
├── student-mobile-app/      # Flutter mobile app
│   ├── lib/providers/      # State management
│   ├── lib/services/       # API and database services
│   ├── lib/screens/        # UI screens
│   └── lib/widgets/        # Reusable widgets
└── edge-server/            # Raspberry Pi server
    ├── routes/             # API routes
    ├── services/           # Business logic
    ├── scripts/            # Setup and management scripts
    └── data/               # Local database
```

### Development Commands

```bash
# Backend development
cd backend && npm run dev

# Frontend development
cd teacher-dashboard && npm start

# Mobile app development
cd student-mobile-app && flutter run

# Edge server development
cd edge-server && npm run dev
```

## 🧪 Testing

### Backend Testing
```bash
cd backend/
npm test
npm run test:integration
```

### Frontend Testing
```bash
cd teacher-dashboard/
npm test
npm run test:e2e
```

### Mobile App Testing
```bash
cd student-mobile-app/
flutter test
flutter driver --target=test_driver/app.dart
```

## 📋 System Requirements

### Minimum Hardware Requirements
- **Cloud Server**: 2GB RAM, 2 CPU cores, 20GB storage
- **Raspberry Pi**: Pi 4 with 4GB RAM, 32GB SD card
- **Student Devices**: Android 8.0+ or iOS 12.0+
- **Teacher Devices**: Modern web browser

### Network Requirements
- **Internet**: Minimum 1 Mbps for initial content sync
- **Local WiFi**: 802.11n for device connectivity
- **Range**: 50-100 meter coverage depending on environment

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

### Common Issues

#### Edge Server Won't Start
```bash
# Check services
sudo systemctl status eduplatform-edge
sudo systemctl status hostapd
sudo systemctl status dnsmasq

# Check logs
sudo journalctl -u eduplatform-edge -f
```

#### WiFi Hotspot Not Working
```bash
# Restart networking
sudo systemctl restart hostapd
sudo systemctl restart dnsmasq

# Check interface status
ip addr show wlan0
```

#### Sync Issues
```bash
# Check cloud connectivity
curl -v https://your-cloud-api.com/api/health

# Force sync
cd /home/eduplatform/edge-server
node -e "require('./services/sync-service').forceSyncNow()"
```

### Getting Help
- Check the troubleshooting section
- Review logs for error messages
- Consult the API documentation
- Open an issue on GitHub

## 🔮 Future Enhancements

- [ ] Video streaming capabilities
- [ ] Voice/audio lesson support
- [ ] Multi-language interface
- [ ] Advanced analytics dashboard
- [ ] Parent/guardian portal
- [ ] Gamification features
- [ ] Collaborative learning tools
- [ ] Assessment scheduling
- [ ] Backup and disaster recovery
- [ ] Performance optimization

---

**Built with ❤️ for Education**

This platform aims to bridge the digital divide in education by providing robust offline-first learning tools for remote and underserved communities.