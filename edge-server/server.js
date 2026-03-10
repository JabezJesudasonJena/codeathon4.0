const express = require('express');
const cors = require('cors');
const compression = require('compression');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs').promises;
const cron = require('node-cron');
const http = require('http');
const socketIo = require('socket.io');

// Services
const databaseService = require('./services/database-service');
const syncService = require('./services/sync-service');
const wifiManager = require('./services/wifi-manager');
const systemMonitor = require('./services/system-monitor');

// Routes
const apiRoutes = require('./routes/api');

require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: ["http://localhost:3001", "http://192.168.4.1"],
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 3001;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Global error handling
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  gracefulShutdown();
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdown();
});

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

// Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "ws:", "wss:"],
    },
  },
}));

app.use(compression());
app.use(cors({
  origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3001', 'http://192.168.4.1'],
  credentials: true
}));

app.use(limiter);
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Static file serving
app.use('/static', express.static(path.join(__dirname, 'public/static')));
app.use('/materials', express.static(path.join(__dirname, 'public/materials')));
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const health = await systemMonitor.getSystemHealth();
    res.json({
      status: health.status,
      timestamp: health.timestamp,
      server: 'eduplatform-edge-server',
      version: '1.0.0',
      environment: NODE_ENV,
      uptime: process.uptime(),
      checks: health.checks
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

// System status endpoint
app.get('/api/system/status', async (req, res) => {
  try {
    const metrics = systemMonitor.getMetrics();
    res.json({
      success: true,
      data: metrics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// WiFi management endpoints
app.get('/api/wifi/status', async (req, res) => {
  try {
    const status = await wifiManager.getStatus();
    res.json({ success: true, data: status });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/wifi/start', async (req, res) => {
  try {
    const result = await wifiManager.startHotspot();
    res.json({ success: true, data: result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/wifi/stop', async (req, res) => {
  try {
    const result = await wifiManager.stopHotspot();
    res.json({ success: true, data: result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Sync management endpoints
app.get('/api/sync/status', async (req, res) => {
  try {
    const status = await syncService.getSyncStatus();
    res.json({ success: true, data: status });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/sync/start', async (req, res) => {
  try {
    const result = await syncService.forceSyncNow();
    res.json({ success: true, data: result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// API routes
app.use('/api', apiRoutes);

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Error:', error);
  res.status(error.status || 500).json({
    success: false,
    error: error.message || 'Internal server error',
    timestamp: new Date().toISOString()
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found',
    path: req.originalUrl
  });
});

// WebSocket handling
io.on('connection', (socket) => {
  console.log('WebSocket client connected:', socket.id);
  
  // Send initial system status
  socket.emit('system:status', systemMonitor.getMetrics());
  
  socket.on('system:request-status', () => {
    socket.emit('system:status', systemMonitor.getMetrics());
  });
  
  socket.on('sync:request-status', async () => {
    try {
      const status = await syncService.getSyncStatus();
      socket.emit('sync:status', status);
    } catch (error) {
      socket.emit('sync:error', { error: error.message });
    }
  });
  
  socket.on('disconnect', () => {
    console.log('WebSocket client disconnected:', socket.id);
  });
});

// Broadcast system updates to all connected clients
setInterval(() => {
  const metrics = systemMonitor.getMetrics();
  io.emit('system:update', metrics);
}, 30000); // Every 30 seconds

// Initialize services
async function initializeServices() {
  try {
    console.log('Initializing Educational Platform Edge Server...');
    
    // Initialize database
    console.log('Initializing database...');
    await databaseService.initialize();
    
    // Initialize sync service
    console.log('Initializing sync service...');
    await syncService.initialize();
    
    // Initialize system monitoring
    console.log('Initializing system monitoring...');
    await systemMonitor.initialize();
    
    // Initialize WiFi manager (skip in development)
    if (NODE_ENV !== 'development' || !process.env.SKIP_WIFI_SETUP) {
      console.log('Initializing WiFi manager...');
      try {
        await wifiManager.getStatus(); // Just check status, don't auto-start
      } catch (error) {
        console.warn('WiFi manager initialization failed:', error.message);
      }
    }
    
    console.log('All services initialized successfully');
  } catch (error) {
    console.error('Failed to initialize services:', error);
    process.exit(1);
  }
}

// Schedule automatic sync every 30 minutes
cron.schedule('*/30 * * * *', async () => {
  try {
    console.log('Starting scheduled sync...');
    const result = await syncService.startSync();
    console.log('Scheduled sync completed:', result.status);
    
    // Broadcast sync update
    io.emit('sync:update', result);
  } catch (error) {
    console.error('Scheduled sync failed:', error);
  }
});

// Schedule database cleanup daily at 2 AM
cron.schedule('0 2 * * *', async () => {
  try {
    console.log('Starting daily database cleanup...');
    await databaseService.cleanup(30); // Clean up data older than 30 days
    console.log('Database cleanup completed');
  } catch (error) {
    console.error('Database cleanup failed:', error);
  }
});

// Schedule system monitoring report daily at 6 AM
cron.schedule('0 6 * * *', async () => {
  try {
    console.log('Generating daily system report...');
    const report = await systemMonitor.generateReport();
    console.log('Daily system report generated');
    
    // You could save this report or send it somewhere
    // For now, just log key metrics
    console.log('System Health:', report.systemHealth.status);
    console.log('Memory Usage:', report.systemMetrics.system.memory.usagePercent + '%');
    if (report.systemMetrics.temperature) {
      console.log('Temperature:', report.systemMetrics.temperature.celsius + '°C');
    }
  } catch (error) {
    console.error('System report generation failed:', error);
  }
});

// Graceful shutdown
function gracefulShutdown() {
  console.log('\nReceived shutdown signal, gracefully shutting down...');
  
  server.close(async () => {
    try {
      // Stop monitoring
      systemMonitor.stopMonitoring();
      
      // Close database connections
      await databaseService.close();
      
      console.log('Edge server shut down gracefully');
      process.exit(0);
    } catch (error) {
      console.error('Error during shutdown:', error);
      process.exit(1);
    }
  });
  
  // Force shutdown after 30 seconds
  setTimeout(() => {
    console.error('Forcing shutdown after timeout');
    process.exit(1);
  }, 30000);
}

// Handle shutdown signals
process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

// Start server
async function startServer() {
  try {
    // Initialize all services first
    await initializeServices();
    
    // Start HTTP server
    server.listen(PORT, '0.0.0.0', () => {
      console.log('');
      console.log('🚀 Educational Platform Edge Server Started Successfully!');
      console.log('');
      console.log('Server Information:');
      console.log(`  Environment: ${NODE_ENV}`);
      console.log(`  Port: ${PORT}`);
      console.log(`  Process ID: ${process.pid}`);
      console.log('');
      console.log('Access Points:');
      console.log(`  Local: http://localhost:${PORT}`);
      console.log(`  Network: http://0.0.0.0:${PORT}`);
      if (NODE_ENV !== 'development') {
        console.log(`  Hotspot: http://192.168.4.1:${PORT} (when WiFi active)`);
      }
      console.log('');
      console.log('API Endpoints:');
      console.log(`  Health: http://localhost:${PORT}/health`);
      console.log(`  API: http://localhost:${PORT}/api`);
      console.log(`  System Status: http://localhost:${PORT}/api/system/status`);
      console.log('');
      console.log('Management:');
      console.log('  Stop: Ctrl+C or SIGTERM');
      console.log('  Logs: Check console output');
      if (NODE_ENV !== 'development') {
        console.log('  Scripts: ./scripts/ directory');
      }
      console.log('');
    });
    
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Start the server
startServer();
    const memInfo = process.memoryUsage();
    
    res.json({
      system: {
        uptime: process.uptime(),
        memory: {
          used: Math.round(memInfo.heapUsed / 1024 / 1024),
          total: Math.round(memInfo.heapTotal / 1024 / 1024)
        },
        disk: {
          free: Math.round(diskInfo.free / 1024 / 1024 / 1024),
          total: Math.round(diskInfo.total / 1024 / 1024 / 1024),
          usage: Math.round((diskInfo.total - diskInfo.free) / diskInfo.total * 100)
        },
        wifi: await wifiManager.getStatus(),
        sync: await syncService.getStatus()
      }
    });
  } catch (error) {
    console.error('Error getting system status:', error);
    res.status(500).json({ error: 'Failed to get system status' });
  }
});

// API routes
app.use('/api', apiRoutes);

// WebSocket server for real-time updates
const wss = new WebSocket.Server({ port: 8080 });

wss.on('connection', (ws) => {
  console.log('Client connected via WebSocket');
  
  ws.on('message', async (message) => {
    try {
      const data = JSON.parse(message);
      console.log('Received:', data);
      
      switch (data.type) {
        case 'sync-status':
          ws.send(JSON.stringify({
            type: 'sync-status',
            data: await syncService.getStatus()
          }));
          break;
          
        case 'system-status':
          const diskInfo = await diskusage.check('/');
          ws.send(JSON.stringify({
            type: 'system-status',
            data: {
              uptime: process.uptime(),
              disk: diskInfo,
              connections: wss.clients.size
            }
          }));
          break;
      }
    } catch (error) {
      console.error('WebSocket message error:', error);
    }
  });
  
  ws.on('close', () => {
    console.log('Client disconnected');
  });
});

// Scheduled tasks
// Sync with cloud server every 30 minutes
cron.schedule('*/30 * * * *', async () => {
  console.log('Starting scheduled cloud sync...');
  try {
    await syncService.syncWithCloud();
  } catch (error) {
    console.error('Scheduled sync failed:', error);
  }
});

// Clean old cache every day at 2 AM
cron.schedule('0 2 * * *', async () => {
  console.log('Starting cache cleanup...');
  try {
    await contentCache.cleanup();
  } catch (error) {
    console.error('Cache cleanup failed:', error);
  }
});

// Backup data every day at 3 AM
cron.schedule('0 3 * * *', async () => {
  console.log('Starting data backup...');
  try {
    await backupData();
  } catch (error) {
    console.error('Data backup failed:', error);
  }
});

async function backupData() {
  const backupDir = path.join(__dirname, 'backups');
  const timestamp = new Date().toISOString().split('T')[0];
  const backupFile = path.join(backupDir, `backup-${timestamp}.db`);
  
  try {
    await fs.mkdir(backupDir, { recursive: true });
    
    // Copy SQLite database
    const dbPath = path.join(__dirname, 'data', 'edge.db');
    await fs.copyFile(dbPath, backupFile);
    
    console.log(`Data backup completed: ${backupFile}`);
    
    // Keep only last 7 days of backups
    const files = await fs.readdir(backupDir);
    const backupFiles = files
      .filter(f => f.startsWith('backup-') && f.endsWith('.db'))
      .sort()
      .reverse();
    
    for (let i = 7; i < backupFiles.length; i++) {
      await fs.unlink(path.join(backupDir, backupFiles[i]));
    }
  } catch (error) {
    console.error('Backup failed:', error);
  }
}

// Initialize database and services
async function initializeServer() {
  try {
    // Ensure data directory exists
    await fs.mkdir(path.join(__dirname, 'data'), { recursive: true });
    await fs.mkdir(path.join(__dirname, 'cache'), { recursive: true });
    await fs.mkdir(path.join(__dirname, 'logs'), { recursive: true });
    
    // Initialize database
    const dbPath = path.join(__dirname, 'data', 'edge.db');
    const db = new sqlite3.Database(dbPath);
    
    // Create tables
    await initializeDatabase(db);
    
    // Initialize services
    await syncService.initialize(db, CLOUD_SERVER);
    await contentCache.initialize();
    
    console.log('Edge server initialized successfully');
    
    // Start WiFi hotspot if configured
    if (process.env.ENABLE_WIFI_HOTSPOT === 'true') {
      try {
        await wifiManager.startHotspot();
        console.log('WiFi hotspot started');
      } catch (error) {
        console.error('Failed to start WiFi hotspot:', error);
      }
    }
    
  } catch (error) {
    console.error('Server initialization failed:', error);
    process.exit(1);
  }
}

async function initializeDatabase(db) {
  return new Promise((resolve, reject) => {
    const schema = `
      -- Users table
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        name TEXT NOT NULL,
        role TEXT DEFAULT 'student',
        grade_level INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      
      -- Lessons table
      CREATE TABLE IF NOT EXISTS lessons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cloud_id INTEGER,
        title TEXT NOT NULL,
        description TEXT,
        content TEXT,
        subject TEXT NOT NULL,
        grade_level INTEGER NOT NULL,
        difficulty TEXT NOT NULL,
        estimated_duration INTEGER,
        resources TEXT,
        file_path TEXT,
        thumbnail_path TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_synced DATETIME
      );
      
      -- Quizzes table
      CREATE TABLE IF NOT EXISTS quizzes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cloud_id INTEGER,
        lesson_id INTEGER,
        title TEXT NOT NULL,
        description TEXT,
        questions TEXT NOT NULL,
        time_limit INTEGER,
        passing_score INTEGER DEFAULT 70,
        max_attempts INTEGER DEFAULT 3,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_synced DATETIME,
        FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE
      );
      
      -- User progress table
      CREATE TABLE IF NOT EXISTS user_progress (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        lesson_id INTEGER,
        status TEXT DEFAULT 'not_started',
        progress_percentage REAL DEFAULT 0,
        time_spent INTEGER DEFAULT 0,
        last_accessed DATETIME,
        completed_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        synced BOOLEAN DEFAULT 0,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE,
        UNIQUE(user_id, lesson_id)
      );
      
      -- Quiz attempts table
      CREATE TABLE IF NOT EXISTS quiz_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        quiz_id INTEGER,
        score REAL,
        answers TEXT,
        started_at DATETIME,
        completed_at DATETIME,
        time_taken INTEGER,
        attempt_number INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        synced BOOLEAN DEFAULT 0,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        FOREIGN KEY (quiz_id) REFERENCES quizzes (id) ON DELETE CASCADE
      );
      
      -- Sync log table
      CREATE TABLE IF NOT EXISTS sync_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sync_type TEXT NOT NULL,
        status TEXT NOT NULL,
        message TEXT,
        items_synced INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      
      -- System settings table
      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT UNIQUE NOT NULL,
        value TEXT NOT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      
      -- Create indexes for better performance
      CREATE INDEX IF NOT EXISTS idx_lessons_subject ON lessons(subject);
      CREATE INDEX IF NOT EXISTS idx_lessons_grade_level ON lessons(grade_level);
      CREATE INDEX IF NOT EXISTS idx_user_progress_user_lesson ON user_progress(user_id, lesson_id);
      CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_quiz ON quiz_attempts(user_id, quiz_id);
      CREATE INDEX IF NOT EXISTS idx_sync_log_created_at ON sync_log(created_at);
      
      -- Insert default admin user if not exists
      INSERT OR IGNORE INTO users (email, password_hash, name, role) 
      VALUES ('admin@edge.local', '$2a$10$M9z9YeJP8kW2Mv8NQXOy7eD3h8.TZ5M8J7K8L9.N2V3B4C5A6B7C8', 'Edge Admin', 'admin');
    `;
    
    db.exec(schema, (err) => {
      if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });
}

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Shutting down edge server...');
  
  try {
    // Close WebSocket server
    wss.close();
    
    // Stop WiFi hotspot if running
    if (process.env.ENABLE_WIFI_HOTSPOT === 'true') {
      await wifiManager.stopHotspot();
    }
    
    console.log('Edge server shutdown complete');
    process.exit(0);
  } catch (error) {
    console.error('Error during shutdown:', error);
    process.exit(1);
  }
});

// Start server
initializeServer().then(() => {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Edge server running on http://0.0.0.0:${PORT}`);
    console.log(`📡 WebSocket server running on port 8080`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  });
});