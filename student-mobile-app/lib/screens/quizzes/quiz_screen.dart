import 'package:flutter/material.dart';

class QuizScreen extends StatelessWidget {
  const QuizScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Quiz'),
      ),
      body: const Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.quiz, size: 64, color: Colors.grey),
            SizedBox(height: 16),
            Text('Quiz Screen', style: TextStyle(fontSize: 18)),
            SizedBox(height: 8),
            Text('Quiz functionality coming soon!', style: TextStyle(color: Colors.grey)),
          ],
        ),
      ),
    );
  }
}