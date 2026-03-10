import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/auth_provider.dart';
import '../../providers/offline_provider.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Settings'),
        automaticallyImplyLeading: false,
      ),
      body: Consumer2<AuthProvider, OfflineProvider>(
        builder: (context, authProvider, offlineProvider, _) {
          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              // User Profile Section
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Row(
                    children: [
                      CircleAvatar(
                        radius: 30,
                        backgroundColor: const Color(0xFF667EEA),
                        child: Text(
                          authProvider.userName.isNotEmpty
                              ? authProvider.userName.substring(0, 1).toUpperCase()
                              : 'U',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 24,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              authProvider.userName,
                              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              authProvider.userEmail,
                              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                color: Colors.grey[600],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              
              const SizedBox(height: 24),
              
              // Connection Status
              Card(
                child: ListTile(
                  leading: Icon(
                    offlineProvider.isOnline
                        ? (offlineProvider.useEdgeServer ? Icons.wifi : Icons.cloud)
                        : Icons.wifi_off,
                    color: Color(offlineProvider.connectionStatusColorValue),
                  ),
                  title: const Text('Connection'),
                  subtitle: Text(offlineProvider.connectionStatus),
                  trailing: Icon(
                    Icons.circle,
                    color: Color(offlineProvider.connectionStatusColorValue),
                    size: 12,
                  ),
                ),
              ),
              
              const SizedBox(height: 16),
              
              // Sync Status
              Card(
                child: ListTile(
                  leading: Icon(
                    offlineProvider.isSyncing
                        ? Icons.sync
                        : (offlineProvider.pendingItems > 0 ? Icons.sync_problem : Icons.sync),
                    color: offlineProvider.isSyncing
                        ? Colors.blue
                        : (offlineProvider.pendingItems > 0 ? Colors.orange : Colors.green),
                  ),
                  title: const Text('Sync Status'),
                  subtitle: Text(offlineProvider.syncStatus),
                  trailing: offlineProvider.pendingItems > 0
                      ? TextButton(
                          onPressed: () async {
                            await offlineProvider.forcSync();
                          },
                          child: const Text('Sync Now'),
                        )
                      : null,
                ),
              ),
              
              const SizedBox(height: 24),
              
              // Settings Options
              Card(
                child: Column(
                  children: [
                    ListTile(
                      leading: const Icon(Icons.download),
                      title: const Text('Download Content'),
                      subtitle: const Text('Download lessons for offline use'),
                      trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                      onTap: () {
                        _showDownloadDialog(context);
                      },
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.storage),
                      title: const Text('Storage'),
                      subtitle: const Text('Manage offline content'),
                      trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                      onTap: () {
                        _showStorageDialog(context, offlineProvider);
                      },
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.help),
                      title: const Text('Help & Support'),
                      trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                      onTap: () {
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(content: Text('Help feature coming soon!')),
                        );
                      },
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.info),
                      title: const Text('About'),
                      trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                      onTap: () {
                        _showAboutDialog(context);
                      },
                    ),
                  ],
                ),
              ),
              
              const SizedBox(height: 24),
              
              // Logout Button
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () async {
                    final confirmed = await showDialog<bool>(
                      context: context,
                      builder: (context) => AlertDialog(
                        title: const Text('Logout'),
                        content: const Text('Are you sure you want to logout?'),
                        actions: [
                          TextButton(
                            onPressed: () => Navigator.of(context).pop(false),
                            child: const Text('Cancel'),
                          ),
                          ElevatedButton(
                            onPressed: () => Navigator.of(context).pop(true),
                            child: const Text('Logout'),
                          ),
                        ],
                      ),
                    );
                    
                    if (confirmed == true) {
                      await authProvider.logout();
                      if (context.mounted) {
                        Navigator.of(context).pushReplacementNamed('/login');
                      }
                    }
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.red,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 16),
                  ),
                  child: const Text('Logout'),
                ),
              ),
              
              const SizedBox(height: 32),
            ],
          );
        },
      ),
    );
  }

  void _showDownloadDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Download Content'),
        content: const Text('This feature allows you to download lessons for offline use. Coming soon!'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('OK'),
          ),
        ],
      ),
    );
  }

  void _showStorageDialog(BuildContext context, OfflineProvider offlineProvider) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Storage Info'),
        content: FutureBuilder<Map<String, dynamic>>(
          future: offlineProvider.getStorageInfo(),
          builder: (context, snapshot) {
            if (!snapshot.hasData) {
              return const CircularProgressIndicator();
            }
            
            final info = snapshot.data!;
            return Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Lessons stored: ${info['totalLessons']}'),
                const SizedBox(height: 8),
                Text('Pending sync: ${info['pendingSync']}'),
                const SizedBox(height: 8),
                Text('Storage used: ~${info['storageUsed']} KB'),
                if (info['lastSyncTime'] != null) ...[
                  const SizedBox(height: 8),
                  Text('Last sync: ${info['lastSyncTime']}'),
                ],
              ],
            );
          },
        ),
        actions: [
          TextButton(
            onPressed: () async {
              await offlineProvider.clearOfflineData();
              if (context.mounted) {
                Navigator.of(context).pop();
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Offline data cleared')),
                );
              }
            },
            child: const Text('Clear Data'),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  void _showAboutDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('About EduPlatform'),
        content: const Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Version: 1.0.0'),
            SizedBox(height: 8),
            Text('An offline-first educational platform for schools in remote areas.'),
            SizedBox(height: 8),
            Text('Features:'),
            Text('• Offline content access'),
            Text('• Progress tracking'),
            Text('• Interactive quizzes'),
            Text('• Edge server support'),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('OK'),
          ),
        ],
      ),
    );
  }
}