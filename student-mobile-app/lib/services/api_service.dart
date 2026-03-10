import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';

class ApiService {
  static const String baseUrl = 'http://localhost:3000/api'; // Update with your server URL
  static const String edgeServerUrl = 'http://192.168.4.1:3000/api'; // Edge server IP
  
  static final ApiService instance = ApiService._internal();
  factory ApiService() => instance;
  ApiService._internal();

  String? _token;
  bool _useEdgeServer = false;

  String get currentBaseUrl => _useEdgeServer ? edgeServerUrl : baseUrl;

  Future<void> initialize() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString('auth_token');
    _useEdgeServer = prefs.getBool('use_edge_server') ?? false;
  }

  Future<bool> isConnected() async {
    final connectivityResult = await Connectivity().checkConnectivity();
    return connectivityResult != ConnectivityResult.none;
  }

  Future<bool> switchToEdgeServer() async {
    try {
      final response = await http.get(
        Uri.parse('$edgeServerUrl/health'),
        headers: {'Content-Type': 'application/json'},
      ).timeout(const Duration(seconds: 5));
      
      if (response.statusCode == 200) {
        _useEdgeServer = true;
        final prefs = await SharedPreferences.getInstance();
        await prefs.setBool('use_edge_server', true);
        return true;
      }
    } catch (e) {
      print('Edge server not available: $e');
    }
    return false;
  }

  Future<void> switchToCloudServer() async {
    _useEdgeServer = false;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('use_edge_server', false);
  }

  Map<String, String> get _headers {
    final headers = {'Content-Type': 'application/json'};
    if (_token != null) {
      headers['Authorization'] = 'Bearer $_token';
    }
    return headers;
  }

  Future<ApiResponse> _request(
    String method,
    String endpoint, {
    Map<String, dynamic>? body,
    bool requiresAuth = true,
  }) async {
    try {
      final url = Uri.parse('$currentBaseUrl$endpoint');
      late http.Response response;

      switch (method.toUpperCase()) {
        case 'GET':
          response = await http.get(url, headers: _headers);
          break;
        case 'POST':
          response = await http.post(
            url,
            headers: _headers,
            body: body != null ? jsonEncode(body) : null,
          );
          break;
        case 'PUT':
          response = await http.put(
            url,
            headers: _headers,
            body: body != null ? jsonEncode(body) : null,
          );
          break;
        case 'DELETE':
          response = await http.delete(url, headers: _headers);
          break;
        default:
          throw ArgumentError('Unsupported HTTP method: $method');
      }

      if (response.statusCode == 401 && requiresAuth) {
        // Token expired, clear it and redirect to login
        await logout();
        throw ApiException('Authentication failed', 401);
      }

      final responseData = response.body.isNotEmpty 
        ? jsonDecode(response.body) 
        : {};

      return ApiResponse(
        statusCode: response.statusCode,
        data: responseData,
        success: response.statusCode >= 200 && response.statusCode < 300,
      );
    } on SocketException {
      throw ApiException('No internet connection', 0);
    } on HttpException {
      throw ApiException('Server error', 500);
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException('Request failed: $e', 0);
    }
  }

  // Authentication
  Future<ApiResponse> login(String email, String password) async {
    final response = await _request(
      'POST',
      '/auth/login',
      body: {'email': email, 'password': password},
      requiresAuth: false,
    );

    if (response.success && response.data['token'] != null) {
      _token = response.data['token'];
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('auth_token', _token!);
      await prefs.setString('user_data', jsonEncode(response.data['user']));
    }

    return response;
  }

  Future<ApiResponse> register(Map<String, dynamic> userData) async {
    return await _request(
      'POST',
      '/auth/register',
      body: userData,
      requiresAuth: false,
    );
  }

  Future<void> logout() async {
    _token = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('auth_token');
    await prefs.remove('user_data');
  }

  Future<ApiResponse> getCurrentUser() async {
    return await _request('GET', '/auth/me');
  }

  // Lessons
  Future<ApiResponse> getLessons({
    String? subject,
    int? gradeLevel,
    String? search,
  }) async {
    final queryParams = <String, String>{};
    if (subject != null) queryParams['subject'] = subject;
    if (gradeLevel != null) queryParams['gradeLevel'] = gradeLevel.toString();
    if (search != null) queryParams['search'] = search;

    final queryString = queryParams.entries
        .map((e) => '${e.key}=${Uri.encodeComponent(e.value)}')
        .join('&');
    
    final endpoint = queryString.isEmpty ? '/lessons' : '/lessons?$queryString';
    return await _request('GET', endpoint);
  }

  Future<ApiResponse> getLesson(int id) async {
    return await _request('GET', '/lessons/$id');
  }

  // Quizzes
  Future<ApiResponse> getQuizzesForLesson(int lessonId) async {
    return await _request('GET', '/quizzes/lesson/$lessonId');
  }

  Future<ApiResponse> getQuiz(int id) async {
    return await _request('GET', '/quizzes/$id');
  }

  Future<ApiResponse> submitQuizAttempt(int quizId, Map<String, dynamic> attemptData) async {
    return await _request('POST', '/quizzes/$quizId/attempts', body: attemptData);
  }

  // Progress
  Future<ApiResponse> syncProgress(List<Map<String, dynamic>> progressData) async {
    return await _request('POST', '/progress/sync', body: {'progressData': progressData});
  }

  Future<ApiResponse> getUserProgress() async {
    return await _request('GET', '/progress/user');
  }

  Future<ApiResponse> updateProgress(int lessonId, Map<String, dynamic> progressData) async {
    return await _request('PUT', '/progress/lesson/$lessonId', body: progressData);
  }

  // Analytics
  Future<ApiResponse> getLearningAnalytics() async {
    return await _request('GET', '/analytics/learning');
  }

  // Offline sync
  Future<ApiResponse> syncOfflineData(List<Map<String, dynamic>> queueData) async {
    return await _request('POST', '/sync/offline', body: {'syncData': queueData});
  }

  // Content downloads
  Future<List<int>> downloadContent(String url, String filePath) async {
    try {
      final response = await http.get(Uri.parse(url));
      final file = File(filePath);
      await file.writeAsBytes(response.bodyBytes);
      return response.bodyBytes;
    } catch (e) {
      throw ApiException('Failed to download content: $e', 0);
    }
  }
}

class ApiResponse {
  final int statusCode;
  final dynamic data;
  final bool success;
  final String? error;

  ApiResponse({
    required this.statusCode,
    required this.data,
    required this.success,
    this.error,
  });

  @override
  String toString() {
    return 'ApiResponse(statusCode: $statusCode, success: $success, data: $data, error: $error)';
  }
}

class ApiException implements Exception {
  final String message;
  final int statusCode;

  ApiException(this.message, this.statusCode);

  @override
  String toString() {
    return 'ApiException: $message (Status: $statusCode)';
  }
}