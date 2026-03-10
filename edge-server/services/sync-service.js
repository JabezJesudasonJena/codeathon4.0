const axios = require('axios');
const fs = require('fs').promises;
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');

class SyncService {
  constructor() {
    this.cloudApiUrl = process.env.CLOUD_API_URL || 'http://localhost:3000/api';
    this.syncToken = process.env.SYNC_TOKEN || null;
    this.db = null;
    this.syncInProgress = false;
    this.lastSyncTime = null;
    this.syncQueue = [];
    this.maxRetries = 3;
    this.retryDelay = 5000; // 5 seconds
  }

  async initialize() {
    try {
      // Open database connection
      this.db = await open({
        filename: path.join(__dirname, '../data/edge.db'),
        driver: sqlite3.Database
      });

      // Create sync metadata table
      await this.db.exec(`
        CREATE TABLE IF NOT EXISTS sync_metadata (
          id INTEGER PRIMARY KEY,
          table_name TEXT UNIQUE,
          last_sync_time DATETIME,
          sync_direction TEXT,
          status TEXT,
          error_message TEXT
        )
      `);

      // Load last sync time
      await this.loadSyncMetadata();
      
      console.log('Sync service initialized');
    } catch (error) {
      console.error('Failed to initialize sync service:', error);
      throw error;
    }
  }

  async loadSyncMetadata() {
    try {
      const metadata = await this.db.get(
        'SELECT last_sync_time FROM sync_metadata WHERE table_name = ? ORDER BY last_sync_time DESC LIMIT 1',
        ['global']
      );
      
      if (metadata) {
        this.lastSyncTime = new Date(metadata.last_sync_time);
      }
    } catch (error) {
      console.warn('Could not load sync metadata:', error.message);
    }
  }

  async startSync() {
    if (this.syncInProgress) {
      return { status: 'already_running', message: 'Sync already in progress' };
    }

    try {
      this.syncInProgress = true;
      console.log('Starting data synchronization...');

      // Check cloud connectivity
      const isOnline = await this.checkCloudConnectivity();
      if (!isOnline) {
        throw new Error('Cloud API is not accessible');
      }

      // Authenticate with cloud
      if (!this.syncToken) {
        await this.authenticateWithCloud();
      }

      // Sync data in both directions
      await this.syncFromCloud();
      await this.syncToCloud();

      // Update sync metadata
      await this.updateSyncMetadata();

      console.log('Data synchronization completed successfully');
      return { 
        status: 'success', 
        timestamp: new Date().toISOString(),
        message: 'Sync completed successfully'
      };

    } catch (error) {
      console.error('Sync failed:', error);
      await this.logSyncError(error);
      return { 
        status: 'error', 
        error: error.message,
        timestamp: new Date().toISOString()
      };
    } finally {
      this.syncInProgress = false;
    }
  }

  async checkCloudConnectivity() {
    try {
      const response = await axios.get(`${this.cloudApiUrl}/health`, {
        timeout: 10000
      });
      return response.status === 200;
    } catch (error) {
      console.warn('Cloud connectivity check failed:', error.message);
      return false;
    }
  }

  async authenticateWithCloud() {
    try {
      const response = await axios.post(`${this.cloudApiUrl}/auth/edge-login`, {
        edgeId: process.env.EDGE_ID || 'edge-001',
        secret: process.env.EDGE_SECRET || 'default-secret'
      });
      
      this.syncToken = response.data.token;
      console.log('Authenticated with cloud successfully');
    } catch (error) {
      throw new Error(`Cloud authentication failed: ${error.message}`);
    }
  }

  async syncFromCloud() {
    console.log('Syncing data from cloud to edge...');
    
    try {
      // Sync lessons
      await this.syncLessonsFromCloud();
      
      // Sync quizzes
      await this.syncQuizzesFromCloud();
      
      // Sync user progress updates
      await this.syncProgressFromCloud();
      
      console.log('Downloaded updates from cloud');
    } catch (error) {
      console.error('Failed to sync from cloud:', error);
      throw error;
    }
  }

  async syncLessonsFromCloud() {
    try {
      const since = this.lastSyncTime ? this.lastSyncTime.toISOString() : null;
      
      const response = await axios.get(`${this.cloudApiUrl}/lessons/sync`, {
        headers: { Authorization: `Bearer ${this.syncToken}` },
        params: { since }
      });

      const lessons = response.data.lessons || [];
      
      for (const lesson of lessons) {
        // Upsert lesson
        await this.db.run(`
          INSERT OR REPLACE INTO lessons (
            id, title, description, content, grade_level, 
            subject, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          lesson.id, lesson.title, lesson.description, lesson.content,
          lesson.grade_level, lesson.subject, lesson.created_at, lesson.updated_at
        ]);

        // Download lesson materials if needed
        if (lesson.materials && lesson.materials.length > 0) {
          await this.downloadLessonMaterials(lesson);
        }
      }

      console.log(`Synced ${lessons.length} lessons from cloud`);
    } catch (error) {
      console.error('Failed to sync lessons from cloud:', error);
      throw error;
    }
  }

  async syncQuizzesFromCloud() {
    try {
      const since = this.lastSyncTime ? this.lastSyncTime.toISOString() : null;
      
      const response = await axios.get(`${this.cloudApiUrl}/quizzes/sync`, {
        headers: { Authorization: `Bearer ${this.syncToken}` },
        params: { since }
      });

      const quizzes = response.data.quizzes || [];
      
      for (const quiz of quizzes) {
        // Upsert quiz
        await this.db.run(`
          INSERT OR REPLACE INTO quizzes (
            id, lesson_id, title, description, questions, 
            time_limit, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          quiz.id, quiz.lesson_id, quiz.title, quiz.description,
          JSON.stringify(quiz.questions), quiz.time_limit,
          quiz.created_at, quiz.updated_at
        ]);
      }

      console.log(`Synced ${quizzes.length} quizzes from cloud`);
    } catch (error) {
      console.error('Failed to sync quizzes from cloud:', error);
      throw error;
    }
  }

  async syncProgressFromCloud() {
    try {
      const since = this.lastSyncTime ? this.lastSyncTime.toISOString() : null;
      
      const response = await axios.get(`${this.cloudApiUrl}/progress/sync`, {
        headers: { Authorization: `Bearer ${this.syncToken}` },
        params: { since }
      });

      const progressData = response.data.progress || [];
      
      for (const progress of progressData) {
        await this.db.run(`
          INSERT OR REPLACE INTO user_progress (
            user_id, lesson_id, completed, score, time_spent,
            last_accessed, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          progress.user_id, progress.lesson_id, progress.completed,
          progress.score, progress.time_spent, progress.last_accessed,
          progress.created_at, progress.updated_at
        ]);
      }

      console.log(`Synced ${progressData.length} progress records from cloud`);
    } catch (error) {
      console.error('Failed to sync progress from cloud:', error);
      throw error;
    }
  }

  async syncToCloud() {
    console.log('Syncing data from edge to cloud...');
    
    try {
      // Upload quiz attempts
      await this.uploadQuizAttempts();
      
      // Upload user progress
      await this.uploadUserProgress();
      
      // Upload analytics data
      await this.uploadAnalyticsData();
      
      console.log('Uploaded local data to cloud');
    } catch (error) {
      console.error('Failed to sync to cloud:', error);
      throw error;
    }
  }

  async uploadQuizAttempts() {
    try {
      // Get unsynced quiz attempts
      const attempts = await this.db.all(`
        SELECT * FROM quiz_attempts 
        WHERE synced_to_cloud IS NULL OR synced_to_cloud = 0
        ORDER BY created_at
      `);

      if (attempts.length === 0) {
        return;
      }

      const response = await axios.post(`${this.cloudApiUrl}/quiz-attempts/bulk`, {
        attempts: attempts
      }, {
        headers: { Authorization: `Bearer ${this.syncToken}` }
      });

      // Mark as synced
      const attemptIds = attempts.map(a => a.id);
      await this.db.run(`
        UPDATE quiz_attempts 
        SET synced_to_cloud = 1, synced_at = CURRENT_TIMESTAMP
        WHERE id IN (${attemptIds.map(() => '?').join(',')})
      `, attemptIds);

      console.log(`Uploaded ${attempts.length} quiz attempts to cloud`);
    } catch (error) {
      console.error('Failed to upload quiz attempts:', error);
      throw error;
    }
  }

  async uploadUserProgress() {
    try {
      const progress = await this.db.all(`
        SELECT * FROM user_progress 
        WHERE synced_to_cloud IS NULL OR synced_to_cloud = 0
        ORDER BY updated_at
      `);

      if (progress.length === 0) {
        return;
      }

      const response = await axios.post(`${this.cloudApiUrl}/progress/bulk`, {
        progress: progress
      }, {
        headers: { Authorization: `Bearer ${this.syncToken}` }
      });

      // Mark as synced
      const progressIds = progress.map(p => p.id);
      await this.db.run(`
        UPDATE user_progress 
        SET synced_to_cloud = 1, synced_at = CURRENT_TIMESTAMP
        WHERE id IN (${progressIds.map(() => '?').join(',')})
      `, progressIds);

      console.log(`Uploaded ${progress.length} progress records to cloud`);
    } catch (error) {
      console.error('Failed to upload user progress:', error);
      throw error;
    }
  }

  async uploadAnalyticsData() {
    try {
      // Get analytics data that needs to be synced
      const analytics = await this.db.all(`
        SELECT 'lesson_access' as event_type, lesson_id as resource_id, 
               user_id, created_at as timestamp
        FROM user_progress 
        WHERE synced_to_cloud IS NULL OR synced_to_cloud = 0
        
        UNION
        
        SELECT 'quiz_attempt' as event_type, quiz_id as resource_id,
               user_id, created_at as timestamp
        FROM quiz_attempts
        WHERE synced_to_cloud IS NULL OR synced_to_cloud = 0
      `);

      if (analytics.length === 0) {
        return;
      }

      await axios.post(`${this.cloudApiUrl}/analytics/events`, {
        events: analytics
      }, {
        headers: { Authorization: `Bearer ${this.syncToken}` }
      });

      console.log(`Uploaded ${analytics.length} analytics events to cloud`);
    } catch (error) {
      console.error('Failed to upload analytics data:', error);
      // Don't throw - analytics upload is not critical
    }
  }

  async downloadLessonMaterials(lesson) {
    try {
      const materialsDir = path.join(__dirname, '../public/materials');
      
      // Ensure materials directory exists
      await fs.mkdir(materialsDir, { recursive: true });

      for (const material of lesson.materials) {
        const materialPath = path.join(materialsDir, material.filename);
        
        // Check if material already exists
        try {
          await fs.access(materialPath);
          continue; // File already exists
        } catch {
          // File doesn't exist, download it
        }

        const response = await axios.get(material.url, {
          responseType: 'stream',
          headers: { Authorization: `Bearer ${this.syncToken}` }
        });

        const writer = require('fs').createWriteStream(materialPath);
        response.data.pipe(writer);

        await new Promise((resolve, reject) => {
          writer.on('finish', resolve);
          writer.on('error', reject);
        });

        console.log(`Downloaded material: ${material.filename}`);
      }
    } catch (error) {
      console.error(`Failed to download materials for lesson ${lesson.id}:`, error);
      // Don't throw - material download is not critical for sync
    }
  }

  async updateSyncMetadata() {
    try {
      const now = new Date().toISOString();
      
      await this.db.run(`
        INSERT OR REPLACE INTO sync_metadata (
          table_name, last_sync_time, sync_direction, status
        ) VALUES (?, ?, ?, ?)
      `, ['global', now, 'bidirectional', 'success']);

      this.lastSyncTime = new Date(now);
    } catch (error) {
      console.error('Failed to update sync metadata:', error);
    }
  }

  async logSyncError(error) {
    try {
      await this.db.run(`
        INSERT OR REPLACE INTO sync_metadata (
          table_name, last_sync_time, sync_direction, status, error_message
        ) VALUES (?, ?, ?, ?, ?)
      `, ['global', new Date().toISOString(), 'bidirectional', 'error', error.message]);
    } catch (dbError) {
      console.error('Failed to log sync error to database:', dbError);
    }
  }

  async getSyncStatus() {
    try {
      const metadata = await this.db.get(`
        SELECT * FROM sync_metadata 
        WHERE table_name = 'global' 
        ORDER BY last_sync_time DESC 
        LIMIT 1
      `);

      const pendingUploads = await this.db.get(`
        SELECT 
          (SELECT COUNT(*) FROM quiz_attempts WHERE synced_to_cloud IS NULL OR synced_to_cloud = 0) +
          (SELECT COUNT(*) FROM user_progress WHERE synced_to_cloud IS NULL OR synced_to_cloud = 0) as pending_count
      `);

      return {
        lastSync: metadata ? metadata.last_sync_time : null,
        lastSyncStatus: metadata ? metadata.status : 'never',
        syncInProgress: this.syncInProgress,
        pendingUploads: pendingUploads ? pendingUploads.pending_count : 0,
        errorMessage: metadata ? metadata.error_message : null,
        cloudConnected: await this.checkCloudConnectivity()
      };
    } catch (error) {
      return {
        error: error.message
      };
    }
  }

  async forceSyncNow() {
    if (this.syncInProgress) {
      throw new Error('Sync already in progress');
    }

    return await this.startSync();
  }

  async resetSyncData() {
    try {
      // Mark all data as unsynced
      await this.db.run('UPDATE quiz_attempts SET synced_to_cloud = 0');
      await this.db.run('UPDATE user_progress SET synced_to_cloud = 0');
      
      // Clear sync metadata
      await this.db.run('DELETE FROM sync_metadata');
      
      this.lastSyncTime = null;
      
      return { success: true, message: 'Sync data reset successfully' };
    } catch (error) {
      throw new Error(`Failed to reset sync data: ${error.message}`);
    }
  }

  // Schedule automatic sync
  scheduleSync() {
    // Try to sync every 30 minutes
    setInterval(async () => {
      if (!this.syncInProgress && await this.checkCloudConnectivity()) {
        console.log('Starting scheduled sync...');
        await this.startSync();
      }
    }, 30 * 60 * 1000); // 30 minutes
  }
}

module.exports = new SyncService();