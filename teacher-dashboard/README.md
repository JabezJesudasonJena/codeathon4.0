# Teacher Dashboard

A modern React-based dashboard for teachers to manage educational content, track student progress, and analyze learning analytics.

## Features

- 🔐 **Authentication** - Secure login system with JWT tokens
- 📊 **Analytics Dashboard** - Real-time insights into student performance
- 📚 **Lesson Management** - Create, edit, and organize lessons
- 👥 **Student Tracking** - Monitor individual student progress
- 📈 **Data Visualization** - Interactive charts and graphs
- 🎯 **Adaptive Learning** - AI-powered insights and recommendations

## Tech Stack

- **Frontend**: React 18 + React Router
- **Charts**: Chart.js with React wrappers
- **HTTP Client**: Axios
- **Styling**: Custom CSS with responsive design
- **Icons**: Unicode emojis (no external dependencies)

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Set Environment Variables
Create a `.env` file in the root directory:
```env
REACT_APP_API_URL=http://localhost:3000/api
```

### 3. Start Development Server
```bash
npm start
```

The application will open at `http://localhost:3001`

## Demo Credentials

For testing purposes, use these demo credentials:
- **Email**: teacher@example.com
- **Password**: password123

## Available Scripts

- `npm start` - Runs the app in development mode
- `npm test` - Launches the test runner
- `npm run build` - Builds the app for production
- `npm run eject` - Ejects from Create React App (one-way operation)

## Project Structure

```
src/
├── components/          # Reusable UI components
│   ├── LessonModal.js  # Modal for creating/editing lessons
│   └── Navigation.js   # Main navigation component
├── context/            # React context providers
│   └── AuthContext.js  # Authentication state management
├── pages/              # Main application pages
│   ├── Login.js        # Authentication page
│   ├── Dashboard.js    # Main dashboard with overview
│   ├── Lessons.js      # Lesson management interface
│   ├── Students.js     # Student progress tracking
│   └── Analytics.js    # Advanced analytics and insights
├── services/           # API integration
│   └── api.js          # HTTP client and API methods
├── styles/             # Styling
│   └── App.css         # Main stylesheet
├── App.js              # Main application component
└── index.js            # Application entry point
```

## Key Features

### Dashboard
- Overview statistics and metrics
- Weekly progress trends
- Student engagement levels
- At-risk student alerts

### Lesson Management
- Create interactive lessons with multimedia content
- Organize by subject and grade level
- Set learning objectives and prerequisites
- Track lesson performance analytics

### Student Analytics
- Individual student progress tracking
- Performance visualization
- Learning style identification
- Adaptive learning recommendations

### Advanced Analytics
- Real-time engagement metrics
- Subject performance comparison
- Learning pattern analysis
- AI-powered insights

## API Integration

The dashboard connects to a Node.js/Express backend API. Main endpoints include:

- `POST /auth/login` - User authentication
- `GET /auth/me` - Get current user info
- `GET /lessons` - Fetch lessons with filtering
- `POST /lessons` - Create new lesson
- `PUT /lessons/:id` - Update lesson
- `DELETE /lessons/:id` - Delete lesson
- `GET /analytics/class` - Class performance data
- `GET /analytics/at-risk` - At-risk students

## Offline Support

The teacher dashboard includes offline capabilities:
- Service worker for caching
- Local storage for authentication
- Graceful degradation when API is unavailable

## Responsive Design

The interface is fully responsive and works across:
- Desktop computers (primary use case)
- Tablets (iPad, Android tablets)
- Mobile devices (iPhone, Android phones)

## Browser Support

- Chrome 80+
- Firefox 75+
- Safari 13+
- Edge 80+

## Production Deployment

### Build for Production
```bash
npm run build
```

### Deploy to Web Server
Copy the `build/` directory to your web server. The app can be served from any static file server or CDN.

### Environment Configuration
Set the production API URL:
```env
REACT_APP_API_URL=https://your-api-domain.com/api
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is part of the EduPlatform educational system and is intended for educational purposes.