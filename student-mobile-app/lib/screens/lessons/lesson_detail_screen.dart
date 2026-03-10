import 'package:flutter/material.dart';

class LessonDetailScreen extends StatelessWidget {
  final Map<String, dynamic> lesson;

  const LessonDetailScreen({super.key, required this.lesson});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(lesson['title'] ?? 'Lesson'),
      ),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.book_outlined, size: 64, color: Colors.grey),
            const SizedBox(height: 16),
            Text(lesson['title'] ?? 'Lesson Detail'),
            const SizedBox(height: 8),
            const Text('Lesson content will be displayed here'),
          ],
        ),
      ),
    );
  }
}