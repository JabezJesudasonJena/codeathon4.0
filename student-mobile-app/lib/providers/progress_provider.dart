import 'package:flutter/foundation.dart';
import '../services/api_service.dart';
import '../services/database_service.dart';
import 'auth_provider.dart';

class ProgressProvider with ChangeNotifier {
  List<Map<String, dynamic>> _progressList = [];
  Map<String, dynamic>? _currentProgress;
  bool _isLoading = false;
  String? _error;
  bool _isSyncing = false;

  List<Map<String, dynamic>> get progressList => _progressList;
  Map<String, dynamic>? get currentProgress => _currentProgress;
  bool get isLoading => _isLoading;
  bool get isSyncing => _isSyncing;
  String? get error => _error;

  double get overallProgress {
    if (_progressList.isEmpty) return 0.0;
    
    final totalProgress = _progressList
        .map((progress) => (progress['progress_percentage'] as double? ?? 0.0))
        .fold(0.0, (sum, progress) => sum + progress);
    
    return totalProgress / _progressList.length;
  }

  int get completedLessons {
    return _progressList
        .where((progress) => progress['status'] == 'completed')
        .length;
  }

  int get inProgressLessons {
    return _progressList
        .where((progress) => progress['status'] == 'in_progress')
        .length;
  }

  Map<String, int> get subjectProgress {
    final subjects = <String, List<double>>{};
    
    for (final progress in _progressList) {
      final subject = progress['subject']?.toString() ?? 'Unknown';
      final percentage = (progress['progress_percentage'] as double? ?? 0.0);
      
      if (subjects.containsKey(subject)) {
        subjects[subject]!.add(percentage);
      } else {
        subjects[subject] = [percentage];
      }
    }
    
    return subjects.map((subject, percentages) {
      final avgProgress = percentages.fold(0.0, (sum, p) => sum + p) / percentages.length;
      return MapEntry(subject, avgProgress.round());
    });
  }

  Future<void> loadUserProgress(int userId, {bool forceRefresh = false}) async {
    _setLoading(true);
    _clearError();

    try {
      // Load from local database first
      if (!forceRefresh) {
        _progressList = await DatabaseService.instance.getUserProgress(userId);
        notifyListeners();
      }

      // Try to sync with server
      try {
        final response = await ApiService.instance.getUserProgress();
        
        if (response.success) {
          final serverProgress = List<Map<String, dynamic>>.from(response.data['progress']);
          
          // Update local database
          for (final progress in serverProgress) {
            await DatabaseService.instance.insertOrUpdateProgress({
              'user_id': userId,
              'lesson_id': progress['lessonId'],
              'status': progress['status'],
              'progress_percentage': progress['progressPercentage']?.toDouble() ?? 0.0,
              'time_spent': progress['timeSpent'] ?? 0,
              'last_accessed': progress['lastAccessed'] ?? DateTime.now().toIso8601String(),
              'completed_at': progress['completedAt'],
              'created_at': progress['createdAt'] ?? DateTime.now().toIso8601String(),
              'updated_at': DateTime.now().toIso8601String(),
              'is_synced': 1,
            });
          }

          // Reload from database to get consistent structure
          _progressList = await DatabaseService.instance.getUserProgress(userId);
        }
      } catch (e) {
        print('Failed to sync with server: $e');
      }
    } catch (e) {
      _setError('Failed to load progress: ${e.toString()}');
    } finally {
      _setLoading(false);
    }
  }

  Future<void> updateLessonProgress({
    required int userId,
    required int lessonId,
    required String status,
    required double progressPercentage,
    int timeSpent = 0,
  }) async {
    try {
      final now = DateTime.now().toIso8601String();
      final progressData = {
        'user_id': userId,
        'lesson_id': lessonId,
        'status': status,
        'progress_percentage': progressPercentage,
        'time_spent': timeSpent,
        'last_accessed': now,
        'completed_at': status == 'completed' ? now : null,
        'created_at': now,
        'updated_at': now,
        'is_synced': 0, // Mark as not synced
      };

      // Update local database
      await DatabaseService.instance.insertOrUpdateProgress(progressData);
      
      // Add to offline sync queue
      await DatabaseService.instance.addToOfflineQueue(
        'UPDATE',
        'user_progress',
        lessonId,
        progressData,
      );

      // Update current progress if this is the active lesson
      if (_currentProgress != null && _currentProgress!['lesson_id'] == lessonId) {
        _currentProgress = {..._currentProgress!, ...progressData};
      }

      // Reload progress list
      await loadUserProgress(userId, forceRefresh: false);

      // Try to sync immediately if online
      try {
        await syncProgress();
      } catch (e) {
        print('Immediate sync failed, will sync later: $e');
      }

      notifyListeners();
    } catch (e) {
      _setError('Failed to update progress: ${e.toString()}');
    }
  }

  Future<Map<String, dynamic>?> getLessonProgress(int userId, int lessonId) async {
    try {
      final progress = await DatabaseService.instance.getProgress(userId, lessonId);
      _currentProgress = progress;
      notifyListeners();
      return progress;
    } catch (e) {
      print('Error getting lesson progress: $e');
      return null;
    }
  }

  Future<void> syncProgress() async {
    if (_isSyncing) return;
    
    _setSyncing(true);
    
    try {
      final unsyncedQueue = await DatabaseService.instance.getOfflineQueue();
      final progressUpdates = unsyncedQueue
          .where((item) => item['table_name'] == 'user_progress')
          .toList();

      if (progressUpdates.isNotEmpty) {
        final syncData = progressUpdates.map((item) => {
          'id': item['id'],
          'lessonId': item['record_id'],
          'data': item['data'],
        }).toList();

        final response = await ApiService.instance.syncProgress(syncData);
        
        if (response.success) {
          // Mark items as synced and remove from queue
          for (final update in progressUpdates) {
            await DatabaseService.instance.removeFromOfflineQueue(update['id']);
          }
          
          // Mark progress records as synced
          // This would need additional database operations
        }
      }
    } catch (e) {
      print('Progress sync failed: $e');
    } finally {
      _setSyncing(false);
    }
  }

  Future<void> startLesson(int userId, int lessonId) async {
    await updateLessonProgress(
      userId: userId,
      lessonId: lessonId,
      status: 'in_progress',
      progressPercentage: 0.0,
    );
  }

  Future<void> completeLesson(int userId, int lessonId, int totalTimeSpent) async {
    await updateLessonProgress(
      userId: userId,
      lessonId: lessonId,
      status: 'completed',
      progressPercentage: 100.0,
      timeSpent: totalTimeSpent,
    );
  }

  Future<void> pauseLesson(int userId, int lessonId, double currentProgress, int timeSpent) async {
    await updateLessonProgress(
      userId: userId,
      lessonId: lessonId,
      status: 'in_progress',
      progressPercentage: currentProgress,
      timeSpent: timeSpent,
    );
  }

  // Quiz progress methods
  Future<void> recordQuizAttempt({
    required int userId,
    required int quizId,
    required double score,
    required Map<String, dynamic> answers,
    required int timeTaken,
    required int attemptNumber,
  }) async {
    try {
      final attemptData = {
        'user_id': userId,
        'quiz_id': quizId,
        'score': score,
        'answers': answers.toString(), // JSON string
        'started_at': DateTime.now().subtract(Duration(seconds: timeTaken)).toIso8601String(),
        'completed_at': DateTime.now().toIso8601String(),
        'time_taken': timeTaken,
        'attempt_number': attemptNumber,
        'created_at': DateTime.now().toIso8601String(),
        'is_synced': 0,
      };

      await DatabaseService.instance.insertQuizAttempt(attemptData);
      
      // Add to sync queue
      await DatabaseService.instance.addToOfflineQueue(
        'INSERT',
        'quiz_attempts',
        quizId,
        attemptData,
      );

      // Try to sync immediately
      try {
        final response = await ApiService.instance.submitQuizAttempt(quizId, attemptData);
        if (response.success) {
          // Mark as synced in local database
        }
      } catch (e) {
        print('Failed to sync quiz attempt: $e');
      }

      notifyListeners();
    } catch (e) {
      _setError('Failed to record quiz attempt: ${e.toString()}');
    }
  }

  Future<List<Map<String, dynamic>>> getQuizAttempts(int userId, int quizId) async {
    try {
      return await DatabaseService.instance.getQuizAttempts(userId, quizId);
    } catch (e) {
      print('Error getting quiz attempts: $e');
      return [];
    }
  }

  void _setLoading(bool value) {
    _isLoading = value;
    notifyListeners();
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

  // Analytics and insights
  Map<String, dynamic> getWeeklyProgress() {
    final now = DateTime.now();
    final weekAgo = now.subtract(const Duration(days: 7));
    
    final recentProgress = _progressList.where((progress) {
      final lastAccessed = DateTime.tryParse(progress['last_accessed'] ?? '');
      return lastAccessed != null && lastAccessed.isAfter(weekAgo);
    }).toList();

    return {
      'totalLessons': recentProgress.length,
      'completedLessons': recentProgress.where((p) => p['status'] == 'completed').length,
      'averageProgress': recentProgress.isEmpty ? 0.0 :
        recentProgress.map((p) => p['progress_percentage'] as double? ?? 0.0)
          .fold(0.0, (sum, progress) => sum + progress) / recentProgress.length,
      'totalTimeSpent': recentProgress.map((p) => p['time_spent'] as int? ?? 0)
          .fold(0, (sum, time) => sum + time),
    };
  }

  List<Map<String, dynamic>> getTopPerformingSubjects() {
    return subjectProgress.entries
        .map((entry) => {
          'subject': entry.key,
          'progress': entry.value,
        })
        .toList()
        ..sort((a, b) => b['progress'].compareTo(a['progress']));
  }
}