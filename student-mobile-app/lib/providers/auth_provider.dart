import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'dart:convert';
import '../services/api_service.dart';
import '../services/database_service.dart';

class AuthProvider with ChangeNotifier {
  bool _isAuthenticated = false;
  bool _isLoading = true;
  Map<String, dynamic>? _user;
  String? _error;

  bool get isAuthenticated => _isAuthenticated;
  bool get isLoading => _isLoading;
  Map<String, dynamic>? get user => _user;
  String? get error => _error;

  AuthProvider() {
    _checkAuthStatus();
  }

  Future<void> _checkAuthStatus() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString('auth_token');
      final userData = prefs.getString('user_data');

      if (token != null && userData != null) {
        _user = jsonDecode(userData);
        _isAuthenticated = true;
        
        // Verify token with server if connected
        try {
          final response = await ApiService.instance.getCurrentUser();
          if (response.success) {
            _user = response.data['user'];
            await _saveUserData(_user!);
          }
        } catch (e) {
          // Use cached user data if server unavailable
          print('Using cached user data: $e');
        }
      }
    } catch (e) {
      print('Error checking auth status: $e');
      await _clearAuthData();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> login(String email, String password) async {
    _setLoading(true);
    _clearError();

    try {
      // Try to connect to edge server first
      await ApiService.instance.switchToEdgeServer();
      
      final response = await ApiService.instance.login(email, password);

      if (response.success) {
        _user = response.data['user'];
        _isAuthenticated = true;
        
        // Save user to local database
        await DatabaseService.instance.insertUser({
          'id': _user!['id'],
          'email': _user!['email'],
          'name': _user!['name'],
          'grade_level': _user!['gradeLevel'],
          'avatar_url': _user!['avatarUrl'],
          'learning_style': _user!['learningStyle'],
          'created_at': DateTime.now().toIso8601String(),
          'updated_at': DateTime.now().toIso8601String(),
        });

        await _saveUserData(_user!);
        _setLoading(false);
        return true;
      } else {
        _setError(response.data['message'] ?? 'Login failed');
        _setLoading(false);
        return false;
      }
    } catch (e) {
      _setError('Login failed: ${e.toString()}');
      _setLoading(false);
      return false;
    }
  }

  Future<bool> register(Map<String, dynamic> userData) async {
    _setLoading(true);
    _clearError();

    try {
      final response = await ApiService.instance.register(userData);

      if (response.success) {
        // Auto-login after successful registration
        return await login(userData['email'], userData['password']);
      } else {
        _setError(response.data['message'] ?? 'Registration failed');
        _setLoading(false);
        return false;
      }
    } catch (e) {
      _setError('Registration failed: ${e.toString()}');
      _setLoading(false);
      return false;
    }
  }

  Future<void> logout() async {
    _setLoading(true);

    try {
      await ApiService.instance.logout();
      await _clearAuthData();
      await DatabaseService.instance.clearAllData();
      
      _isAuthenticated = false;
      _user = null;
    } catch (e) {
      print('Error during logout: $e');
    } finally {
      _setLoading(false);
      notifyListeners();
    }
  }

  Future<void> updateUser(Map<String, dynamic> updates) async {
    if (_user != null) {
      _user = {..._user!, ...updates};
      await _saveUserData(_user!);
      notifyListeners();
    }
  }

  Future<void> _saveUserData(Map<String, dynamic> userData) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('user_data', jsonEncode(userData));
  }

  Future<void> _clearAuthData() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('auth_token');
    await prefs.remove('user_data');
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
  bool get isStudent => _user?['role'] == 'student' || _user?['role'] == null;
  bool get isTeacher => _user?['role'] == 'teacher';
  
  String get userName => _user?['name'] ?? 'User';
  String get userEmail => _user?['email'] ?? '';
  int get userGrade => _user?['gradeLevel'] ?? 1;
  String get userLearningStyle => _user?['learningStyle'] ?? 'visual';
}