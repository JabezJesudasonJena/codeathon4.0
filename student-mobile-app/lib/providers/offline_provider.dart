import 'package:flutter/foundation.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'dart:async';
import '../services/api_service.dart';
import '../services/database_service.dart';

class OfflineProvider with ChangeNotifier {
  bool _isOnline = true;
  bool _isSyncing = false;
  bool _useEdgeServer = false;
  String? _error;
  DateTime? _lastSyncTime;
  int _pendingItems = 0;

  StreamSubscription<ConnectivityResult>? _connectivitySubscription;

  bool get isOnline => _isOnline;
  bool get isSyncing => _isSyncing;
  bool get useEdgeServer => _useEdgeServer;
  String? get error => _error;
  DateTime? get lastSyncTime => _lastSyncTime;
  int get pendingItems => _pendingItems;

  OfflineProvider() {
    _initConnectivityMonitoring();
    _loadOfflineState();
  }

  Future<void> _initConnectivityMonitoring() async {
    // Check initial connectivity
    final connectivityResult = await Connectivity().checkConnectivity();
    _updateConnectionState(connectivityResult);

    // Listen for connectivity changes
    _connectivitySubscription = Connectivity()
        .onConnectivityChanged
        .listen(_updateConnectionState);
  }

  void _updateConnectionState(ConnectivityResult result) async {
    final wasOnline = _isOnline;
    _isOnline = result != ConnectivityResult.none;
    
    if (_isOnline && !wasOnline) {
      // Just came online - try to sync
      _onConnectivityRestored();
    } else if (!_isOnline && wasOnline) {
      // Just went offline
      _onConnectivityLost();
    }
    
    notifyListeners();
  }

  Future<void> _onConnectivityRestored() async {
    print('Connectivity restored - attempting sync');
    
    // Try to connect to edge server first
    await _checkEdgeServerAvailability();
    
    // Start background sync
    await syncPendingData();
  }

  void _onConnectivityLost() async {
    print('Connectivity lost - switching to offline mode');
    _isSyncing = false;
    await _updatePendingItems();
    notifyListeners();
  }

  Future<void> _checkEdgeServerAvailability() async {
    try {
      final Available = await ApiService.instance.switchToEdgeServer();
      if (Available) {
        _useEdgeServer = true;
        print('Connected to edge server');
      } else {
        _useEdgeServer = false;
        await ApiService.instance.switchToCloudServer();
        print('Using cloud server');
      }
      notifyListeners();
    } catch (e) {
      print('Error checking edge server: $e');
    }
  }

  Future<void> syncPendingData() async {
    if (!_isOnline || _isSyncing) return;

    _setSyncing(true);
    _clearError();

    try {
      final offlineQueue = await DatabaseService.instance.getOfflineQueue();
      
      if (offlineQueue.isEmpty) {
        _lastSyncTime = DateTime.now();
        return;
      }

      print('Syncing ${offlineQueue.length} pending items');

      for (final queueItem in offlineQueue) {
        try {
          await _syncQueueItem(queueItem);
          await DatabaseService.instance.removeFromOfflineQueue(queueItem['id']);
        } catch (e) {
          print('Failed to sync item ${queueItem['id']}: $e');
          
          // Increment retry count
          final retryCount = (queueItem['retry_count'] as int? ?? 0) + 1;
          if (retryCount > 3) {
            // Remove after 3 failed attempts
            await DatabaseService.instance.removeFromOfflineQueue(queueItem['id']);
            print('Removed item ${queueItem['id']} after 3 failed attempts');
          }
        }
      }

      _lastSyncTime = DateTime.now();
      await _updatePendingItems();
      
    } catch (e) {
      _setError('Sync failed: ${e.toString()}');
    } finally {
      _setSyncing(false);
    }
  }

  Future<void> _syncQueueItem(Map<String, dynamic> queueItem) async {
    final actionType = queueItem['action_type'];
    final tableName = queueItem['table_name'];
    final data = queueItem['data'];

    switch (tableName) {
      case 'user_progress':
        await _syncProgressItem(actionType, data);
        break;
      case 'quiz_attempts':
        await _syncQuizAttempt(actionType, data);
        break;
      default:
        print('Unknown table for sync: $tableName');
    }
  }

  Future<void> _syncProgressItem(String actionType, String dataJson) async {
    // Parse the JSON data and sync with API
    // Implementation would call the appropriate API endpoints
    print('Syncing progress item: $actionType');
  }

  Future<void> _syncQuizAttempt(String actionType, String dataJson) async {
    // Parse the JSON data and sync quiz attempt with API
    print('Syncing quiz attempt: $actionType');
  }

  Future<void> _loadOfflineState() async {
    await _updatePendingItems();
  }

  Future<void> _updatePendingItems() async {
    try {
      final offlineQueue = await DatabaseService.instance.getOfflineQueue();
      _pendingItems = offlineQueue.length;
      notifyListeners();
    } catch (e) {
      print('Error updating pending items: $e');
    }
  }

  // Manual sync trigger
  Future<void> forcSync() async {
    if (_isSyncing) return;
    
    await _checkEdgeServerAvailability();
    await syncPendingData();
  }

  // Data download for offline use
  Future<void> downloadContentForOffline({
    String? subject,
    int? gradeLevel,
  }) async {
    if (!_isOnline) {
      _setError('Cannot download content while offline');
      return;
    }

    _setSyncing(true);
    _clearError();

    try {
      // Download lessons
      final response = await ApiService.instance.getLessons(
        subject: subject,
        gradeLevel: gradeLevel,
      );

      if (response.success) {
        final lessons = List<Map<String, dynamic>>.from(response.data['lessons']);
        
        for (final lesson in lessons) {
          // Save lesson to local database
          await DatabaseService.instance.insertLesson({
            'server_id': lesson['id'],
            'title': lesson['title'],
            'description': lesson['description'],
            'content': lesson['content'],
            'subject': lesson['subject'],
            'grade_level': lesson['gradeLevel'],
            'difficulty': lesson['difficulty'],
            'estimated_duration': lesson['estimatedDuration'],
            'learning_objectives': lesson['learningObjectives'],
            'prerequisites': lesson['prerequisites'],
            'resources': lesson['resources'],
            'thumbnail_url': lesson['thumbnailUrl'],
            'video_url': lesson['videoUrl'],
            'created_at': lesson['createdAt'] ?? DateTime.now().toIso8601String(),
            'updated_at': lesson['updatedAt'] ?? DateTime.now().toIso8601String(),
            'is_synced': 1,
          });

          // Download associated quizzes
          try {
            final quizResponse = await ApiService.instance.getQuizzesForLesson(lesson['id']);
            if (quizResponse.success) {
              final quizzes = List<Map<String, dynamic>>.from(quizResponse.data['quizzes']);
              
              for (final quiz in quizzes) {
                await DatabaseService.instance.insertQuiz({
                  'server_id': quiz['id'],
                  'lesson_id': lesson['id'], // Use server ID temporarily
                  'title': quiz['title'],
                  'description': quiz['description'],
                  'questions': quiz['questions'],
                  'time_limit': quiz['timeLimit'],
                  'passing_score': quiz['passingScore'],
                  'max_attempts': quiz['maxAttempts'],
                  'created_at': quiz['createdAt'] ?? DateTime.now().toIso8601String(),
                  'updated_at': quiz['updatedAt'] ?? DateTime.now().toIso8601String(),
                  'is_synced': 1,
                });
              }
            }
          } catch (e) {
            print('Failed to download quizzes for lesson ${lesson['id']}: $e');
          }
        }
      }
    } catch (e) {
      _setError('Failed to download content: ${e.toString()}');
    } finally {
      _setSyncing(false);
    }
  }

  // Storage management
  Future<Map<String, dynamic>> getStorageInfo() async {
    try {
      final lessons = await DatabaseService.instance.getLessons();
      final offlineQueue = await DatabaseService.instance.getOfflineQueue();
      
      return {
        'totalLessons': lessons.length,
        'pendingSync': offlineQueue.length,
        'lastSyncTime': _lastSyncTime?.toIso8601String(),
        'storageUsed': lessons.length * 100, // Rough estimate in KB
      };
    } catch (e) {
      return {
        'totalLessons': 0,
        'pendingSync': 0,
        'lastSyncTime': null,
        'storageUsed': 0,
      };
    }
  }

  Future<void> clearOfflineData() async {
    try {
      await DatabaseService.instance.clearAllData();
      _pendingItems = 0;
      _lastSyncTime = null;
      notifyListeners();
    } catch (e) {
      _setError('Failed to clear offline data: ${e.toString()}');
    }
  }

  void _setSyncing(bool value) {
    _isSyncing = value;
    notifyListeners();
  }

  void _setError(String message) {
    _error = message;
    notifyListeners();
  }

  void _clearError() {
    _error = null;
    notifyListeners();
  }

  @override
  void dispose() {
    _connectivitySubscription?.cancel();
    super.dispose();
  }

  // Getters for UI
  String get connectionStatus {
    if (!_isOnline) return 'Offline';
    if (_useEdgeServer) return 'Connected to School Server';
    return 'Connected to Cloud';
  }

  int get connectionStatusColorValue {
    if (!_isOnline) return 0xFFEF4444; // Red
    if (_useEdgeServer) return 0xFF10B981; // Green
    return 0xFF667EEA; // Blue
  }

  String get syncStatus {
    if (_isSyncing) return 'Syncing...';
    if (_pendingItems > 0) return '$_pendingItems items pending sync';
    return 'All data synced';
  }
}