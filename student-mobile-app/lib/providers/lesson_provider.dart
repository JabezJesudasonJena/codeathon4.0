import 'package:flutter/foundation.dart';
import '../services/api_service.dart';
import '../services/database_service.dart';

class LessonProvider with ChangeNotifier {
  List<Map<String, dynamic>> _lessons = [];
  Map<String, dynamic>? _currentLesson;
  bool _isLoading = false;
  String? _error;
  String _searchTerm = '';
  String? _selectedSubject;
  int? _selectedGrade;

  List<Map<String, dynamic>> get lessons => _lessons;
  Map<String, dynamic>? get currentLesson => _currentLesson;
  bool get isLoading => _isLoading;
  String? get error => _error;
  String get searchTerm => _searchTerm;
  String? get selectedSubject => _selectedSubject;
  int? get selectedGrade => _selectedGrade;

  List<String> get availableSubjects {
    return _lessons
        .map((lesson) => lesson['subject']?.toString() ?? '')
        .where((subject) => subject.isNotEmpty)
        .toSet()
        .toList()
      ..sort();
  }

  List<int> get availableGrades {
    return _lessons
        .map((lesson) => lesson['grade_level'] as int? ?? 0)
        .where((grade) => grade > 0)
        .toSet()
        .toList()
      ..sort();
  }

  List<Map<String, dynamic>> get filteredLessons {
    return _lessons.where((lesson) {
      final matchesSearch = _searchTerm.isEmpty ||
          lesson['title']?.toString().toLowerCase().contains(_searchTerm.toLowerCase()) == true ||
          lesson['description']?.toString().toLowerCase().contains(_searchTerm.toLowerCase()) == true;

      final matchesSubject = _selectedSubject == null ||
          lesson['subject'] == _selectedSubject;

      final matchesGrade = _selectedGrade == null ||
          lesson['grade_level'] == _selectedGrade;

      return matchesSearch && matchesSubject && matchesGrade;
    }).toList();
  }

  Future<void> loadLessons({bool forceRefresh = false}) async {
    _setLoading(true);
    _clearError();

    try {
      // Load from local database first
      if (!forceRefresh && _lessons.isEmpty) {
        final localLessons = await DatabaseService.instance.getLessons();
        _lessons = localLessons;
        notifyListeners();
      }

      // Try to fetch from server
      try {
        final response = await ApiService.instance.getLessons(
          subject: _selectedSubject,
          gradeLevel: _selectedGrade,
          search: _searchTerm.isNotEmpty ? _searchTerm : null,
        );

        if (response.success) {
          final serverLessons = List<Map<String, dynamic>>.from(response.data['lessons']);
          
          // Update local database
          for (final lesson in serverLessons) {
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
          }

          // Reload from database to get consistent data structure
          _lessons = await DatabaseService.instance.getLessons();
        }
      } catch (e) {
        // If server request fails, use local data
        print('Failed to fetch from server, using local data: $e');
        if (_lessons.isEmpty) {
          _lessons = await DatabaseService.instance.getLessons();
        }
      }
    } catch (e) {
      _setError('Failed to load lessons: ${e.toString()}');
    } finally {
      _setLoading(false);
    }
  }

  Future<void> loadLesson(int lessonId) async {
    _setLoading(true);
    _clearError();

    try {
      // Try local database first
      _currentLesson = await DatabaseService.instance.getLesson(lessonId);
      
      if (_currentLesson != null) {
        notifyListeners();
      }

      // Try to fetch latest from server
      try {
        final response = await ApiService.instance.getLesson(_currentLesson?['server_id'] ?? lessonId);
        
        if (response.success) {
          final serverLesson = response.data['lesson'];
          
          // Update local database
          await DatabaseService.instance.insertLesson({
            'id': lessonId,
            'server_id': serverLesson['id'],
            'title': serverLesson['title'],
            'description': serverLesson['description'],
            'content': serverLesson['content'],
            'subject': serverLesson['subject'],
            'grade_level': serverLesson['gradeLevel'],
            'difficulty': serverLesson['difficulty'],
            'estimated_duration': serverLesson['estimatedDuration'],
            'learning_objectives': serverLesson['learningObjectives'],
            'prerequisites': serverLesson['prerequisites'],
            'resources': serverLesson['resources'],
            'thumbnail_url': serverLesson['thumbnailUrl'],
            'video_url': serverLesson['videoUrl'],
            'created_at': serverLesson['createdAt'] ?? DateTime.now().toIso8601String(),
            'updated_at': serverLesson['updatedAt'] ?? DateTime.now().toIso8601String(),
            'is_synced': 1,
          });

          _currentLesson = await DatabaseService.instance.getLesson(lessonId);
        }
      } catch (e) {
        print('Failed to fetch lesson from server: $e');
      }
      
      if (_currentLesson == null) {
        _setError('Lesson not found');
      }
    } catch (e) {
      _setError('Failed to load lesson: ${e.toString()}');
    } finally {
      _setLoading(false);
    }
  }

  Future<List<Map<String, dynamic>>> getQuizzesForLesson(int lessonId) async {
    try {
      // Try local database first
      final localQuizzes = await DatabaseService.instance.getQuizzesForLesson(lessonId);
      
      // Try to fetch from server
      try {
        final serverId = _currentLesson?['server_id'] ?? lessonId;
        final response = await ApiService.instance.getQuizzesForLesson(serverId);
        
        if (response.success) {
          final serverQuizzes = List<Map<String, dynamic>>.from(response.data['quizzes']);
          
          // Update local database
          for (final quiz in serverQuizzes) {
            await DatabaseService.instance.insertQuiz({
              'server_id': quiz['id'],
              'lesson_id': lessonId,
              'title': quiz['title'],
              'description': quiz['description'],
              'questions': quiz['questions'], // JSON string
              'time_limit': quiz['timeLimit'],
              'passing_score': quiz['passingScore'],
              'max_attempts': quiz['maxAttempts'],
              'created_at': quiz['createdAt'] ?? DateTime.now().toIso8601String(),
              'updated_at': quiz['updatedAt'] ?? DateTime.now().toIso8601String(),
              'is_synced': 1,
            });
          }
          
          return await DatabaseService.instance.getQuizzesForLesson(lessonId);
        }
      } catch (e) {
        print('Failed to fetch quizzes from server: $e');
      }
      
      return localQuizzes;
    } catch (e) {
      print('Error getting quizzes: $e');
      return [];
    }
  }

  void setSearchTerm(String term) {
    _searchTerm = term;
    notifyListeners();
  }

  void setSelectedSubject(String? subject) {
    _selectedSubject = subject;
    notifyListeners();
  }

  void setSelectedGrade(int? grade) {
    _selectedGrade = grade;
    notifyListeners();
  }

  void clearFilters() {
    _searchTerm = '';
    _selectedSubject = null;
    _selectedGrade = null;
    notifyListeners();
  }

  void clearCurrentLesson() {
    _currentLesson = null;
    notifyListeners();
  }

  void _setLoading(bool value) {
    _isLoading = value;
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

  // Utility methods
  Map<String, dynamic>? getLessonById(int id) {
    try {
      return _lessons.firstWhere((lesson) => lesson['id'] == id);
    } catch (e) {
      return null;
    }
  }

  List<Map<String, dynamic>> getLessonsBySubject(String subject) {
    return _lessons.where((lesson) => lesson['subject'] == subject).toList();
  }

  List<Map<String, dynamic>> getLessonsByDifficulty(String difficulty) {
    return _lessons.where((lesson) => lesson['difficulty'] == difficulty).toList();
  }

  int get totalLessons => _lessons.length;
  int get filteredLessonsCount => filteredLessons.length;
}