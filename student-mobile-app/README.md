# Student Mobile App

A cross-platform Flutter mobile application for offline-first educational content access, designed specifically for schools in remote areas with limited internet connectivity.

## Features

- 🔐 **Secure Authentication** - JWT-based login with offline support
- 📱 **Responsive Design** - Works on phones and tablets (Android & iOS)
- 🌐 **Offline-First Architecture** - Full functionality without internet
- 🔄 **Smart Sync** - Automatic synchronization when connected
- 📊 **Progress Tracking** - Detailed learning analytics
- 🏫 **Edge Server Support** - Connects to local school servers
- 📚 **Interactive Content** - Lessons, quizzes, and multimedia
- 🎯 **Adaptive Learning** - Personalized content recommendations

## Technology Stack

- **Framework**: Flutter 3.x
- **State Management**: Provider pattern
- **Local Database**: SQLite (sqflite)
- **HTTP Client**: http package
- **Storage**: SharedPreferences + Path Provider
- **Connectivity**: connectivity_plus
- **Authentication**: JWT with automatic refresh

## Quick Start

### Prerequisites
- Flutter 3.0 or higher
- Dart 3.0 or higher
- Android Studio / Xcode for device deployment

### 1. Install Dependencies
```bash
cd student-mobile-app
flutter pub get
```

### 2. Configure API Endpoints
Update the API URLs in `lib/services/api_service.dart`:
```dart
static const String baseUrl = 'https://your-cloud-server.com/api';
static const String edgeServerUrl = 'http://192.168.4.1:3000/api';
```

### 3. Run the App
```bash
# Run on connected device/emulator
flutter run

# Build for Android
flutter build apk --release

# Build for iOS
flutter build ios --release
```

## Project Structure

```
lib/
├── main.dart                 # App entry point
├── theme/
│   └── app_theme.dart       # Material Design theme
├── services/               
│   ├── api_service.dart     # HTTP API client
│   └── database_service.dart # SQLite database operations
├── providers/              # State management (Provider pattern)
│   ├── auth_provider.dart   # Authentication state
│   ├── lesson_provider.dart # Lesson data management
│   ├── progress_provider.dart # Learning progress tracking
│   └── offline_provider.dart # Offline/online sync logic
├── screens/               # UI screens
│   ├── splash_screen.dart  # App initialization
│   ├── auth/
│   │   └── login_screen.dart
│   ├── home/
│   │   └── home_screen.dart # Main dashboard
│   ├── lessons/
│   │   ├── lessons_screen.dart
│   │   └── lesson_detail_screen.dart
│   ├── quizzes/
│   │   └── quiz_screen.dart
│   ├── progress/
│   │   └── progress_screen.dart
│   └── settings/
│       └── settings_screen.dart
└── models/                # Data models (coming soon)
```

## Key Features

### Offline-First Architecture
- **Local SQLite Database**: Stores lessons, quizzes, progress, and user data
- **Sync Queue**: Queues actions when offline for later synchronization
- **Smart Caching**: Automatically downloads content for offline use
- **Connectivity Detection**: Seamlessly switches between online/offline modes

### Authentication System
- **JWT Token Management**: Secure authentication with automatic refresh
- **Offline Login**: Works with cached credentials when server unavailable
- **Session Persistence**: Maintains login state across app restarts

### Learning Management
- **Progress Tracking**: Real-time progress updates with offline support
- **Interactive Quizzes**: Complete assessments without internet
- **Adaptive Content**: Personalized recommendations based on performance
- **Multi-subject Support**: Organized content by subject and grade level

### Edge Server Integration
- **Local Network Detection**: Automatically connects to school's local server
- **Fallback to Cloud**: Seamlessly switches to cloud when edge unavailable
- **Content Distribution**: Downloads lessons from nearest available source

## Demo Credentials

For testing purposes:
- **Email**: student@example.com
- **Password**: password123

## Configuration

### Network Settings
The app automatically detects and connects to:
1. **Edge Server** (Local school network): `192.168.4.1:3000`
2. **Cloud Server** (Internet): Configure in api_service.dart

### Database Schema
The app creates the following SQLite tables:
- `users` - User profiles and preferences
- `lessons` - Educational content and metadata
- `quizzes` - Assessment questions and answers
- `user_progress` - Learning progress tracking
- `quiz_attempts` - Quiz submission records
- `offline_queue` - Pending sync operations
- `settings` - App configuration

### Offline Storage
- **Automatic Downloads**: Recent lessons cached automatically
- **Manual Downloads**: Users can download specific content
- **Storage Management**: Built-in tools to manage local storage
- **Sync Indicators**: Clear status of what needs synchronization

## Development

### Adding New Features
1. Create new screens in `lib/screens/`
2. Add state management in `lib/providers/`
3. Update database schema in `database_service.dart`
4. Add API endpoints in `api_service.dart`

### Testing
```bash
# Run unit tests
flutter test

# Run integration tests
flutter test integration_test/
```

### Building for Production
```bash
# Android APK
flutter build apk --release

# Android App Bundle (for Play Store)
flutter build appbundle --release

# iOS (requires Xcode)
flutter build ios --release
```

## Deployment

### Android Distribution
1. Build release APK: `flutter build apk --release`
2. Sign the APK for distribution
3. Deploy via:
   - Direct APK installation
   - Google Play Store
   - Enterprise App Stores

### iOS Distribution
1. Build in Xcode: `flutter build ios --release`
2. Archive and sign with Apple Developer certificate
3. Deploy via:
   - TestFlight (beta testing)
   - App Store
   - Enterprise distribution

### Edge Server Requirements
- Raspberry Pi 4 or equivalent
- WiFi hotspot capability
- Local storage for content caching
- Compatible API endpoints (see backend documentation)

## Performance Optimization

- **Lazy Loading**: Content loaded on demand
- **Image Caching**: Automatic image optimization and caching
- **Database Indexing**: Optimized SQLite queries
- **Memory Management**: Efficient state management with Provider
- **Battery Optimization**: Background sync only when needed

## Security

- **JWT Authentication**: Secure token-based authentication
- **Local Encryption**: Sensitive data encrypted in SQLite
- **Network Security**: HTTPS for all API communications
- **Data Validation**: Input sanitization and validation
- **Offline Security**: Secure local storage without server dependency

## Troubleshooting

### Common Issues

**App won't connect to server:**
- Check network connectivity
- Verify API endpoint URLs
- Ensure edge server is running (if applicable)

**Sync not working:**
- Check internet connection
- Clear offline queue in settings
- Force manual sync

**Login fails:**
- Verify credentials
- Check server status
- Clear app data and retry

### Debug Mode
Enable debug logging in `api_service.dart` for detailed network logs.

### Support
- Version: 1.0.0
- Platform: Flutter 3.x
- Minimum OS: Android 5.0, iOS 11.0

## License

This educational platform is designed for humanitarian and educational purposes in underserved communities.